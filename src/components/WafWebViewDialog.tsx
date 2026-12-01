import { MaterialIcons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BackHandler,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import RNWebView, { type WebViewMessageEvent } from 'react-native-webview';
import { headers as commonHeaders } from '../lib/providers/headers';
import type {
  OpenWebViewOptions,
  OpenWebViewResult,
} from '../lib/providers/types';
import {
  clearSiteJarCookies,
  getJarCookieMap,
  putCookies,
  type JarCookie,
} from '../lib/sandbox/providerCookieJar';
import LoadingIndicator from './ui/LoadingIndicator';
import { providerAuthor } from '../lib/sandbox/providerScope';
import {
  canPromptWaf,
  dismissWafOperations,
  wafCancelledError,
} from '../lib/services/wafSession';
import { authorizeVerification } from '../lib/services/verificationConsentStore';
import { useTheme } from '../context/AppContext';
import { radii, spacing } from '../theme';

const WebView = RNWebView as any;

export interface WafRequest extends OpenWebViewOptions {
  id: number;
  url: string;
  author: string;
  providerValue?: string;
  scope?: AbortSignal;
  resolve: (result: OpenWebViewResult) => void;
  reject: (error: Error) => void;
}

const pickUserAgent = (headers?: Record<string, string>): string | undefined => {
  if (!headers) return undefined;
  const key = Object.keys(headers).find(k => k.toLowerCase() === 'user-agent');
  return key ? headers[key] : undefined;
};

const buildGrabScript = (waitForCookie?: string): string => {
  const targetCookie = waitForCookie ? JSON.stringify(waitForCookie) : 'null';
  return `(function() {
    try {
      var target = ${targetCookie};
      var cookieMap = {};
      (document.cookie || '').split(';').forEach(function(part) {
        var idx = part.indexOf('=');
        if (idx > 0) {
          cookieMap[part.slice(0, idx).trim()] = part.slice(idx + 1).trim();
        }
      });
      if (target && cookieMap[target]) {
        window.ReactNativeWebView.postMessage(JSON.stringify({
          __wafCookie: true,
          name: target,
          value: cookieMap[target],
          cookieMap: cookieMap,
          cookies: document.cookie || '',
          url: window.location.href,
          userAgent: navigator.userAgent
        }));
      }
    } catch (e) {}
    return true;
  })();true;`;
};

const buildCaptureScript = (): string => `(function() {
  try {
    var cookieMap = {};
    (document.cookie || '').split(';').forEach(function(part) {
      var idx = part.indexOf('=');
      if (idx > 0) {
        cookieMap[part.slice(0, idx).trim()] = part.slice(idx + 1).trim();
      }
    });
    window.ReactNativeWebView.postMessage(JSON.stringify({
      __waf: true,
      html: document.documentElement.outerHTML || '',
      cookies: document.cookie || '',
      cookieMap: cookieMap,
      url: window.location.href,
      userAgent: navigator.userAgent
    }));
  } catch (e) {}
})();true;`;

let requestIdCounter = 0;

export function WafWebViewDialog() {
  const { colors, accent } = useTheme();
  const [requests, setRequests] = useState<WafRequest[]>([]);
  const [preparing, setPreparing] = useState(false);
  const [loading, setLoading] = useState(true);
  const requestsRef = useRef<WafRequest[]>([]);
  useEffect(() => {
    requestsRef.current = requests;
  }, [requests]);

  const removeRequest = useCallback((id: number) => {
    setRequests(prev => {
      const next = prev.filter(r => r.id !== id);
      requestsRef.current = next;
      return next;
    });
  }, []);

  const enqueueRequest = useCallback((req: Omit<WafRequest, 'id'>): number => {
    const id = ++requestIdCounter;
    setRequests(prev => {
      const next = [...prev, { ...req, id }];
      requestsRef.current = next;
      return next;
    });
    return id;
  }, []);

  useEffect(() => {
    globalThis.__astraOpenWebView = async (
      url: string,
      options?: OpenWebViewOptions,
      author?: string,
      scope?: AbortSignal,
      providerValue?: string,
    ): Promise<OpenWebViewResult> => {
      if (scope?.aborted) {
        throw new Error('Provider request aborted');
      }
      if (!canPromptWaf(scope)) {
        throw wafCancelledError();
      }
      // Vega parity: no website window is opened until the user consents.
      const provider = providerValue || providerAuthor(author) || 'This provider';
      await authorizeVerification(provider, url, scope);
      if (!canPromptWaf(scope)) {
        throw wafCancelledError();
      }
      return new Promise<OpenWebViewResult>((resolve, reject) => {
        enqueueRequest({
          ...options,
          url,
          author: providerAuthor(author),
          providerValue,
          scope,
          resolve,
          reject,
        });
      });
    };

    return () => {
      dismissWafOperations();
      const pending = requestsRef.current;
      requestsRef.current = [];
      setRequests([]);
      for (const req of pending) {
        req.reject(wafCancelledError());
      }
      delete globalThis.__astraOpenWebView;
    };
  }, [enqueueRequest]);

  const activeRequest = requests.length > 0 ? requests[0] : undefined;
  const activeId = activeRequest?.id;
  const activeAuthor = activeRequest?.author;
  const activeUrl = activeRequest?.url;
  const activeHeaders = activeRequest?.headers;
  const webViewRef = useRef<any>(null);
  const settledRef = useRef(false);
  const resolvedIdRef = useRef<number | null>(null);
  // Vega parity: only settle on an html capture after the user taps Done (or a
  // data/token solution arrives). The onLoad capture must NOT auto-close.
  const pendingResolveRef = useRef(false);
  const htmlRef = useRef('');
  const cookiesStringRef = useRef('');
  const cookieMapRef = useRef<Record<string, string>>({});
  const finalUrlRef = useRef('');
  const seedScript = useMemo(() => {
    if (!activeAuthor || !activeUrl) return '';
    const seedMap = getJarCookieMap(activeAuthor, activeUrl);
    return Object.entries(seedMap)
      .map(([name, value]) => {
        const safeName = JSON.stringify(name);
        const safeVal = JSON.stringify(value);
        return `try{document.cookie=${safeName}+"="+${safeVal}+"; path=/";}catch(e){}`;
      })
      .join('\n');
  }, [activeAuthor, activeUrl]);

  const initialUserAgent = useMemo(
    () =>
      activeHeaders
        ? pickUserAgent(activeHeaders) || commonHeaders['User-Agent'] || ''
        : '',
    [activeHeaders],
  );
  const [webViewUserAgentState, setWebViewUserAgentState] = useState<{
    id: number | null;
    ua: string;
  }>({ id: null, ua: '' });
  const activeUserAgent =
    webViewUserAgentState.id === (activeRequest?.id ?? null) && webViewUserAgentState.ua
      ? webViewUserAgentState.ua
      : initialUserAgent;

  const settleActiveRequest = useCallback(
    (req: WafRequest, dismiss = false) => {
      if (settledRef.current || resolvedIdRef.current === req.id) {
        return;
      }
      settledRef.current = true;
      resolvedIdRef.current = req.id;

      const finalUrl = finalUrlRef.current || req.url;
      const cookieMap = cookieMapRef.current;
      const cookieString =
        cookiesStringRef.current ||
        Object.entries(cookieMap)
          .map(([name, value]) => `${name}=${value}`)
          .join('; ');

      if (dismiss) {
        dismissWafOperations();
        req.reject(wafCancelledError());
        removeRequest(req.id);
        return;
      }

      try {
        let expiresAt: number | undefined;
        if (req.waitForCookie && cookieMap[req.waitForCookie]) {
          expiresAt = Date.now() + 12 * 60 * 60 * 1000;
        }
        const host = (() => {
          try {
            return new URL(finalUrl).hostname;
          } catch {
            return '';
          }
        })();
        const jarCookies: JarCookie[] = Object.entries(cookieMap).map(
          ([name, value]) => ({
            name,
            value,
            domain: host || undefined,
            expiresAt,
          }),
        );
        if (jarCookies.length > 0) {
          putCookies(req.author, finalUrl, jarCookies);
          if (req.url !== finalUrl && jarCookies.length > 0) {
            putCookies(req.author, req.url, jarCookies);
          }
        }
    req.resolve({
      data: htmlRef.current,
      cookies: cookieString,
      cookie: cookieString,
      cookieMap,
      userAgent:
        (webViewUserAgentState.id === req.id && webViewUserAgentState.ua) ||
        pickUserAgent(req.headers) ||
        commonHeaders['User-Agent'] ||
        '',
      url: finalUrl,
      expires: expiresAt,
    });
      } catch (err) {
        req.reject(
          err instanceof Error ? err : new Error('Failed to process WAF response'),
        );
      } finally {
        removeRequest(req.id);
      }
    },
    [removeRequest, webViewUserAgentState],
  );

  const resolveWithCapture = useCallback(() => {
    if (!activeRequest || settledRef.current) return;
    pendingResolveRef.current = true;
    // Best-effort fresh capture, then settle right away so tapping Verify/Done
    // closes the card immediately (Vega parity). The onLoad capture already
    // populated htmlRef/cookieMapRef, so we have a valid response regardless.
    try {
      webViewRef.current?.injectJavaScript(`${seedScript}\n${buildCaptureScript()}`);
    } catch {
      // ignore — settle with what we already have
    }
    settleActiveRequest(activeRequest);
  }, [activeRequest, seedScript, settleActiveRequest]);

  const cancelActiveRequest = useCallback(
    (all = false) => {
      if (!activeRequest || settledRef.current) return;
      if (all) {
        dismissWafOperations();
        const pending = requestsRef.current;
        requestsRef.current = [];
        setRequests([]);
        for (const req of pending) {
          if (resolvedIdRef.current !== req.id) {
            resolvedIdRef.current = req.id;
            req.reject(wafCancelledError());
          }
        }
      } else {
        settleActiveRequest(activeRequest, true);
      }
    },
    [activeRequest, settleActiveRequest],
  );

  useEffect(() => {
    settledRef.current = false;
    resolvedIdRef.current = null;
    pendingResolveRef.current = false;
    htmlRef.current = '';
    cookiesStringRef.current = '';
    cookieMapRef.current = {};
    finalUrlRef.current = activeUrl || '';

    if (!activeId || !activeAuthor || !activeUrl) {
      return undefined;
    }

    clearSiteJarCookies(activeAuthor, activeUrl);
    const seedMap = getJarCookieMap(activeAuthor, activeUrl);
    cookieMapRef.current = { ...seedMap };
    cookiesStringRef.current = Object.entries(seedMap)
      .map(([name, value]) => `${name}=${value}`)
      .join('; ');

    queueMicrotask(() => {
      setPreparing(true);
      setLoading(true);
    });
    const prepTimer = setTimeout(() => {
      setPreparing(false);
    }, 120);

    // Vega parity: do NOT cancel the WebView when the provider's abort signal
    // fires. The provider request can time out while the user is still solving
    // the challenge; tying the dialog to that signal made it vanish on its own.
    // The dialog closes only on its own timeoutMs (if any) or user action.
    return () => {
      clearTimeout(prepTimer);
    };
  }, [activeId, activeAuthor, activeUrl]);

  useEffect(() => {
    if (!activeRequest?.timeoutMs || activeRequest.timeoutMs <= 0) {
      return undefined;
    }
    const timer = setTimeout(() => {
      cancelActiveRequest(false);
    }, activeRequest.timeoutMs);
    return () => clearTimeout(timer);
  }, [activeRequest?.id, activeRequest?.timeoutMs, cancelActiveRequest]);

  useEffect(() => {
    if (!activeRequest?.waitForCookie || !activeRequest.url) {
      return undefined;
    }
    const cookieName = activeRequest.waitForCookie;
    let cancelled = false;
    const check = () => {
      if (cancelled || settledRef.current || !webViewRef.current) return;
      try {
        webViewRef.current.injectJavaScript(buildGrabScript(cookieName));
      } catch {}
    };
    check();
    const interval = setInterval(check, 650);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [activeRequest?.id, activeRequest?.waitForCookie, activeRequest?.url]);

  useEffect(() => {
    if (!activeRequest) return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      cancelActiveRequest();
      return true;
    });
    return () => sub.remove();
  }, [activeRequest, cancelActiveRequest]);

  const onWebViewMessage = useCallback(
    (event: WebViewMessageEvent) => {
      try {
        const raw = event.nativeEvent?.data;
        if (!raw || !activeRequest) return;
        const msg = JSON.parse(raw);
        if (msg && (msg.__waf || msg.__wafCookie)) {
          if (typeof msg.cookieMap === 'object' && msg.cookieMap !== null) {
            cookieMapRef.current = { ...cookieMapRef.current, ...msg.cookieMap };
          }
          if (typeof msg.cookies === 'string' && msg.cookies) {
            cookiesStringRef.current = msg.cookies;
          }
          if (typeof msg.url === 'string' && msg.url) {
            finalUrlRef.current = msg.url;
          }
          if (typeof msg.userAgent === 'string' && msg.userAgent) {
            setWebViewUserAgentState({ id: activeRequest.id, ua: msg.userAgent });
          }
          if (msg.__waf) {
            // A real solution payload settles immediately.
            if (msg.data !== undefined || msg.token !== undefined) {
              const payload = msg.data !== undefined ? msg.data : msg.token;
              htmlRef.current =
                typeof payload === 'string' ? payload : JSON.stringify(payload);
              settleActiveRequest(activeRequest);
              return;
            }
            // Otherwise this is the onLoad/Done html capture: store it, and only
            // settle if the user already tapped Done (pendingResolve). The initial
            // onLoad capture must NOT close the dialog on its own.
            if (typeof msg.html === 'string') {
              htmlRef.current = msg.html;
              if (pendingResolveRef.current) {
                pendingResolveRef.current = false;
                settleActiveRequest(activeRequest);
              }
            }
          } else if (msg.__wafCookie) {
            resolveWithCapture();
          }
        }
      } catch {}
    },
    [activeRequest, resolveWithCapture, settleActiveRequest],
  );

  if (!activeRequest) {
    return null;
  }

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      onRequestClose={() => cancelActiveRequest()}>
      <View style={[styles.overlay, { backgroundColor: colors.overlay }]}>
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={[styles.headerRow, { borderBottomColor: colors.border }]}>
            <View style={styles.headerText}>
              <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
                {activeRequest.title || 'Verify you are human'}
              </Text>
              <Text style={[styles.subtitle, { color: colors.textMuted }]} numberOfLines={2}>
                {activeRequest.description ||
                  (activeRequest.waitForCookie
                    ? `Waiting for verification cookie "${activeRequest.waitForCookie}"…`
                    : 'Complete the challenge below, then tap Done.')}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Cancel verification"
              onPress={() => cancelActiveRequest()}
              style={({ pressed }) => [
                styles.iconButton,
                { backgroundColor: pressed ? colors.surfaceAlt : colors.input },
              ]}>
              <MaterialIcons name="close" size={20} color={colors.textMuted} />
            </Pressable>
          </View>

          <View style={[styles.webViewContainer, { backgroundColor: '#09090F' }]}>
            {preparing ? (
              <View style={styles.loadingOverlay}>
                <LoadingIndicator size={20} color={accent.color} />
              </View>
            ) : (
              <WebView
                key={activeRequest.id}
                ref={webViewRef}
                source={{
                  uri: activeRequest.url,
                  headers: activeRequest.headers,
                }}
                userAgent={activeUserAgent}
                javaScriptEnabled
                domStorageEnabled
                thirdPartyCookiesEnabled
                sharedCookiesEnabled
                cacheEnabled={false}
                incognito={false}
                injectedJavaScript={`${seedScript}\n${
                  activeRequest.injectedJavaScript
                    ? `${activeRequest.injectedJavaScript}\n`
                    : ''
                }${buildGrabScript(activeRequest.waitForCookie)}`}
                onLoadStart={() => setLoading(true)}
                onLoadEnd={() => {
                  setLoading(false);
                  try {
                    webViewRef.current?.injectJavaScript(
                      `${seedScript}\n${
                        activeRequest.injectedJavaScript
                          ? `${activeRequest.injectedJavaScript}\n`
                          : ''
                      }${buildCaptureScript()}`,
                    );
                  } catch {}
                }}
                onNavigationStateChange={(navState: any) => {
                  if (navState?.url) {
                    finalUrlRef.current = navState.url;
                  }
                }}
                onMessage={onWebViewMessage}
              />
            )}
            {loading && !preparing ? (
              <View style={styles.loadingBadge} pointerEvents="none">
                <LoadingIndicator size={20} color="#FFFFFF" />
              </View>
            ) : null}
          </View>

          <View style={[styles.footerRow, { borderTopColor: colors.border }]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Reload page"
              onPress={() => webViewRef.current?.reload()}
              style={({ pressed }) => [
                styles.footerButton,
                styles.reloadButton,
                { backgroundColor: pressed ? colors.borderStrong : colors.input },
              ]}>
              <MaterialIcons name="refresh" size={18} color={colors.text} />
              <Text style={[styles.reloadText, { color: colors.text }]}>Reload</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Done verification"
              onPress={resolveWithCapture}
              style={({ pressed }) => [
                styles.footerButton,
                styles.doneButton,
                { backgroundColor: accent.color, opacity: pressed ? 0.85 : 1 },
              ]}>
              <Text style={[styles.doneText, { color: '#08080F' }]}>Done</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    zIndex: 9999,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: 32,
  },
  card: {
    width: '100%',
    maxWidth: 560,
    height: '82%',
    maxHeight: 680,
    borderRadius: radii.xl,
    borderWidth: 1,
    overflow: 'hidden',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
  },
  headerText: { flex: 1 },
  title: { fontSize: 16, fontWeight: '800' },
  subtitle: { fontSize: 12, lineHeight: 17, marginTop: 2, fontWeight: '500' },
  iconButton: {
    width: 34,
    height: 34,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  webViewContainer: {
    flex: 1,
    position: 'relative',
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#09090F',
  },
  loadingBadge: {
    position: 'absolute',
    right: spacing.md,
    bottom: spacing.md,
    padding: 6,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(0,0,0,0.65)',
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderTopWidth: 1,
  },
  footerButton: {
    height: 42,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 6,
  },
  reloadButton: {
    paddingHorizontal: spacing.lg,
  },
  reloadText: {
    fontSize: 13,
    fontWeight: '800',
  },
  doneButton: {
    flex: 1,
  },
  doneText: {
    fontSize: 14,
    fontWeight: '900',
  },
});