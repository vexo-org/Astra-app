/**
 * Provider verification consent (Vega parity).
 *
 * Before a provider is allowed to open a separate WebView window (used to solve
 * its WAF / verify access to its website), the user is shown a consent card
 * ("Open provider website?"). No website is loaded until the user allows it.
 *
 * The decision can be remembered globally (Settings → Preferences → Provider
 * verification windows); the policy is persisted in AsyncStorage.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { dismissWafOperations } from './wafSession';

const POLICY_KEY = 'astra.verification-window-policy.v1';

export type VerificationWindowPolicy = 'ask' | 'allow' | 'block';

export class VerificationDeniedError extends Error {
  constructor(message = 'Provider verification was cancelled.') {
    super(message);
    this.name = 'VerificationDeniedError';
  }
}

export interface ConsentRequest {
  id: number;
  provider: string;
  url: string;
  finish: (allow: boolean, remember?: boolean) => void;
}

let requests: ConsentRequest[] = [];
let policy: VerificationWindowPolicy = 'ask';
let sequence = 0;
const listeners = new Set<() => void>();

const emit = () => {
  for (const listener of listeners) listener();
};

const providerAbortError = () => new Error('Provider request aborted');

export function getVerificationWindowPolicy(): VerificationWindowPolicy {
  return policy;
}

/** Hydrate the persisted policy once at startup. */
export async function loadVerificationWindowPolicy(): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(POLICY_KEY);
    if (raw === 'ask' || raw === 'allow' || raw === 'block') {
      policy = raw;
      emit();
    }
  } catch {
    // keep default 'ask'
  }
}

export function setVerificationWindowPolicy(next: VerificationWindowPolicy): void {
  policy = next;
  emit();
  void AsyncStorage.setItem(POLICY_KEY, next).catch(() => {});
}

export function getConsentRequests(): ConsentRequest[] {
  return requests;
}

export function subscribeConsent(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Resolve once the user has decided whether a provider may open its
 * verification window. Throws VerificationDeniedError when blocked/denied.
 */
export function authorizeVerification(
  provider: string,
  url: string,
  signal?: AbortSignal,
): Promise<void> {
  if (signal?.aborted) return Promise.reject(providerAbortError());
  if (policy === 'block') {
    return Promise.reject(
      new VerificationDeniedError('Provider verification windows are blocked in Settings.'),
    );
  }
  if (policy === 'allow') return Promise.resolve();

  return new Promise<void>((resolve, reject) => {
    const id = ++sequence;
    let settled = false;

    const finish = (allow: boolean, remember = false, error?: Error) => {
      if (settled) return;
      // Never allow a decision for a request whose provider already gave up.
      if (signal?.aborted) {
        allow = false;
        remember = false;
        error = providerAbortError();
      }
      try {
        if (remember) setVerificationWindowPolicy(allow ? 'allow' : 'block');
      } catch (failure) {
        error = failure instanceof Error ? failure : new Error('Could not save verification permission.');
        allow = false;
      }
      settled = true;
      requests = requests.filter(request => request.id !== id);
      emit();
      if (!allow || policy === 'block') {
        dismissWafOperations();
        reject(error || new VerificationDeniedError());
      } else {
        resolve();
      }
      // The remembered choice is global, including verification requests already queued.
      if (remember && !error) {
        for (const pending of [...requests]) pending.finish(allow);
      }
    };

    requests = [...requests, { id, provider, url, finish }];
    emit();
    // NOTE: we intentionally do NOT auto-dismiss on the provider's abort signal.
    // The provider request may time out while the user is still reading the card;
    // tying the card to that signal made it vanish on its own. The card stays
    // until the user chooses, and finish() still denies if the scope is aborted.
  });
}