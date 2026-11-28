import {NativeModules, Platform, DeviceEventEmitter} from 'react-native';

const {AstraDlna} = NativeModules;

export interface DlnaDevice {
  id: string;
  name: string;
  modelName: string;
  model: string;
  host: string;
  controlUrl: string;
  renderingControlUrl: string;
  location: string;
}

class DlnaService {
  private subscription: any = null;
  private discoveryRunning = false;
  private pollingTimer: ReturnType<typeof setInterval> | null = null;
  private pollingGeneration = 0;
  private pollInFlight = false;
  private pollingControlUrl: string | null = null;
  private timelineOffset = 0;
  private sourceDuration = 0;
  private onDeviceFound: ((device: DlnaDevice) => void) | null = null;

  setOnDeviceFound(callback: (device: DlnaDevice) => void): void {
    this.onDeviceFound = callback;
  }

  startDiscovery(): void {
    if (Platform.OS !== 'android' || !AstraDlna) return;
    this.discoveryRunning = true;
    if (!this.subscription) {
      this.subscription = DeviceEventEmitter.addListener(
        'AstraDlnaDeviceFound',
        (device: DlnaDevice) => {
          this.onDeviceFound?.(device);
        },
      );
    }
    AstraDlna.startDiscovery().catch((e: any) => {
      console.warn('Error starting DLNA discovery:', e);
      this.discoveryRunning = false;
    });
    setTimeout(() => this.stopDiscovery(), 8000);
  }

  stopDiscovery(): void {
    this.discoveryRunning = false;
    if (Platform.OS !== 'android' || !AstraDlna) return;
    AstraDlna.stopDiscovery().catch(() => {});
    this.subscription?.remove();
    this.subscription = null;
  }

  async addDeviceByAddress(address: string): Promise<DlnaDevice> {
    if (Platform.OS !== 'android' || !AstraDlna) {
      throw new Error('DLNA is not available');
    }
    const result: any = await AstraDlna.addDeviceByAddress(address);
    return {
      id: result.id,
      name: result.name,
      modelName: result.modelName,
      model: result.model,
      host: result.host,
      controlUrl: result.controlUrl,
      renderingControlUrl: result.renderingControlUrl,
      location: result.location,
    };
  }

  setTimelineContext(offsetSeconds: number, durationSeconds?: number): void {
    const offset = Math.max(0, offsetSeconds);
    const duration = durationSeconds === undefined ? this.sourceDuration : Math.max(0, durationSeconds);
    if (offset === this.timelineOffset && duration === this.sourceDuration) return;
    this.stopPolling();
    this.timelineOffset = offset;
    this.sourceDuration = duration;
    if (this.pollingControlUrl) this.startPolling(this.pollingControlUrl);
  }

  async loadMedia(
    device: DlnaDevice,
    mediaUrl: string,
    title: string,
    subtitleUrl?: string,
    timelineOffset = 0,
    sourceDuration = 0,
  ): Promise<void> {
    if (!device.controlUrl) throw new Error('Device does not support AVTransport');
    this.stopPolling();
    this.timelineOffset = Math.max(0, timelineOffset);
    this.sourceDuration = Math.max(0, sourceDuration);
    const generation = ++this.pollingGeneration;
    await AstraDlna.setAVTransportURI(device.controlUrl, mediaUrl, title, subtitleUrl || null);
    if (generation !== this.pollingGeneration) throw new Error('DLNA load canceled');
    await AstraDlna.play(device.controlUrl);
    if (generation !== this.pollingGeneration) throw new Error('DLNA load canceled');
    this.startPolling(device.controlUrl);
  }

  async play(device: DlnaDevice): Promise<void> {
    if (!device.controlUrl) return;
    await AstraDlna.play(device.controlUrl);
    this.startPolling(device.controlUrl);
  }

  async pause(device: DlnaDevice): Promise<void> {
    if (!device.controlUrl) return;
    this.stopPolling();
    await AstraDlna.pause(device.controlUrl);
  }

  async stop(device: DlnaDevice): Promise<void> {
    if (!device.controlUrl) return;
    this.stopPolling();
    this.timelineOffset = 0;
    this.sourceDuration = 0;
    await AstraDlna.stop(device.controlUrl);
  }

  async seek(device: DlnaDevice, seconds: number): Promise<void> {
    if (!device.controlUrl) return;
    const targetInStream = Math.max(0, seconds - this.timelineOffset);
    await AstraDlna.seek(device.controlUrl, targetInStream);
    this.startPolling(device.controlUrl);
  }

  async setVolume(device: DlnaDevice, volume0to100: number): Promise<void> {
    if (!device.renderingControlUrl) return;
    await AstraDlna.setVolume(device.renderingControlUrl, volume0to100);
  }

  async getVolume(device: DlnaDevice): Promise<number | undefined> {
    if (!device.renderingControlUrl || !AstraDlna?.getVolume) return undefined;
    const result: any = await AstraDlna.getVolume(device.renderingControlUrl);
    return result != null ? result / 100 : undefined;
  }

  async getPositionInfo(device: DlnaDevice): Promise<string> {
    if (!device.controlUrl) return '';
    return AstraDlna.getPositionInfo(device.controlUrl);
  }

  async getMediaInfo(device: DlnaDevice): Promise<string> {
    if (!device.controlUrl) return '';
    return AstraDlna.getMediaInfo(device.controlUrl);
  }

  private startPolling(controlUrl: string): void {
    this.stopPolling();
    this.pollingControlUrl = controlUrl;
    const generation = this.pollingGeneration;
    const offset = this.timelineOffset;
    const sourceDuration = this.sourceDuration;
    this.pollingTimer = setInterval(async () => {
      if (this.pollInFlight || generation !== this.pollingGeneration) return;
      this.pollInFlight = true;
      try {
        const info = await AstraDlna.getPositionInfo(controlUrl);
        if (generation !== this.pollingGeneration) return;
        if (info) {
          // Parse position/duration from XML response
        }
      } catch {
        // Ignored during seek/transitions
      } finally {
        this.pollInFlight = false;
      }
    }, 1000);
  }

  stopPolling(): void {
    this.pollingGeneration++;
    this.pollingControlUrl = null;
    if (this.pollingTimer) {
      clearInterval(this.pollingTimer);
      this.pollingTimer = null;
    }
  }

  destroy(): void {
    this.stopPolling();
    this.timelineOffset = 0;
    this.sourceDuration = 0;
    this.stopDiscovery();
    if (this.subscription) {
      this.subscription.remove();
      this.subscription = null;
    }
  }
}

export const dlnaService = new DlnaService();
