/**
 * AZLAY: LANTERN BRIDGE - COMMERCIAL RELEASE
 * Developer: Azlay Studio
 * QA Lead & Architecture: Senior HTML5 Game Dev (CrazyGames / Poki Standards)
 * Aesthetic: Twilight Japanese Woodblock (Ukiyo-e)
 * Typography: Fredoka Studio Pro
 * Features:
 *  - Contact landing physics: Bridge stops exactly at target pillar contact angle (no floating sticks)
 *  - Reverse traversal (Tap to flip under bridge for fireflies) + Cliff Collision
 *  - Screen shake & Impact Juice
 *  - Blooming Golden Lotus & Harmonic Pentatonic Combo Chimes
 *  - Dynamic Torii gates, stone lanterns (tōrō), grass tufts & animated traveler spirit
 *  - Full CrazyGames SDK v3 lifecycle & rewarded monetization
 */

'use strict';

/* ==========================================================================
   1. HYBRID PLATFORM MONETIZATION (CAPACITOR ADMOB + CRAZYGAMES SDK V3) & HAPTICS
   ========================================================================== */
const ADMOB_CONFIG = {
  android: {
    appId:        'ca-app-pub-3940256099942544~3347511713',
    banner:       'ca-app-pub-3940256099942544/6300978111',
    interstitial: 'ca-app-pub-3940256099942544/1033173712',
    rewarded:     'ca-app-pub-3940256099942544/5224354917'
  },
  ios: {
    appId:        'ca-app-pub-3940256099942544~1458002511',
    banner:       'ca-app-pub-3940256099942544/2934735716',
    interstitial: 'ca-app-pub-3940256099942544/4411468910',
    rewarded:     'ca-app-pub-3940256099942544/1712485313'
  },
  isTesting: true
};

class HapticsManager {
  constructor() {
    this.plugin = window.Capacitor?.Plugins?.Haptics || null;
  }

  _isNative() {
    if (!this.plugin && window.Capacitor?.Plugins?.Haptics) {
      this.plugin = window.Capacitor.Plugins.Haptics;
    }
    return Boolean(window.Capacitor?.isNativePlatform?.() && this.plugin);
  }

  light() {
    if (this._isNative()) {
      try { this.plugin.impact({ style: 'LIGHT' }); } catch (e) {}
    } else if (navigator.vibrate) {
      try { navigator.vibrate(10); } catch (e) {}
    }
  }

  medium() {
    if (this._isNative()) {
      try { this.plugin.impact({ style: 'MEDIUM' }); } catch (e) {}
    } else if (navigator.vibrate) {
      try { navigator.vibrate(22); } catch (e) {}
    }
  }

  heavy() {
    if (this._isNative()) {
      try { this.plugin.impact({ style: 'HEAVY' }); } catch (e) {}
    } else if (navigator.vibrate) {
      try { navigator.vibrate([45, 25, 65]); } catch (e) {}
    }
  }
}

const Haptics = new HapticsManager();

const WakeLockManager = {
  sentinel: null,
  enabled: false,
  async acquire() {
    this.enabled = true;
    if (!('wakeLock' in navigator) || document.hidden || this.sentinel) return;
    try {
      this.sentinel = await navigator.wakeLock.request('screen');
      this.sentinel.addEventListener('release', () => {
        this.sentinel = null;
      });
    } catch (e) {}
  },
  release() {
    this.enabled = false;
    if (this.sentinel) {
      try { this.sentinel.release(); } catch (e) {}
      this.sentinel = null;
    }
  }
};

class CrazyGamesManager {
  constructor() {
    this.sdk = null;
    this.isInitialized = false;
    this.admobPlugin = null;
    this.isNative = Boolean(window.Capacitor?.isNativePlatform?.());
    this.isIos = window.Capacitor?.getPlatform?.() === 'ios';
    this.admobIds = this.isIos ? ADMOB_CONFIG.ios : ADMOB_CONFIG.android;
    this.bannerShowing = false;
    this.deathCount = 0;
    this.init();
  }

  async init() {
    if (this.isNative) {
      try {
        this.admobPlugin = window.Capacitor?.Plugins?.AdMob || null;
        if (this.admobPlugin) {
          await this.admobPlugin.initialize({
            requestTrackingAuthorization: true,
            initializeForTesting: ADMOB_CONFIG.isTesting
          });
          console.log('[AdMob] Native Capacitor AdMob initialized.');
          this.showBanner();
        }
      } catch (e) {
        console.warn('[AdMob] Init warning:', e);
      }
      return;
    }

    try {
      if (window.CrazyGames && window.CrazyGames.SDK) {
        this.sdk = window.CrazyGames.SDK;
        await this.sdk.init();
        this.isInitialized = true;
        console.log('[CrazyGames SDK v3] Commercial initialization successful.');
      } else {
        console.log('[CrazyGames SDK v3] Fallback simulated environment.');
      }
    } catch (e) {
      console.warn('[CrazyGames SDK v3] Fallback active:', e);
    }
  }

  async showBanner() {
    if (!this.isNative || !this.admobPlugin || this.bannerShowing) return;
    try {
      await this.admobPlugin.showBanner({
        adId: this.admobIds.banner,
        adSize: 'BANNER',
        position: 'BOTTOM_CENTER',
        margin: 0,
        isTesting: ADMOB_CONFIG.isTesting
      });
      this.bannerShowing = true;
    } catch (e) {
      console.warn('[AdMob] Banner error:', e);
    }
  }

  async hideBanner() {
    if (!this.isNative || !this.admobPlugin || !this.bannerShowing) return;
    try {
      await this.admobPlugin.hideBanner();
      this.bannerShowing = false;
    } catch (e) {
      console.warn('[AdMob] Hide banner error:', e);
    }
  }

  gameplayStart() {
    if (this.isNative) {
      this.hideBanner();
      return;
    }
    if (this.isInitialized && this.sdk?.game) {
      try { this.sdk.game.gameplayStart(); } catch (e) { console.warn(e); }
    }
  }

  gameplayStop() {
    if (this.isNative) {
      this.showBanner();
      return;
    }
    if (this.isInitialized && this.sdk?.game) {
      try { this.sdk.game.gameplayStop(); } catch (e) { console.warn(e); }
    }
  }

  happytime() {
    if (this.isInitialized && this.sdk?.game) {
      try { this.sdk.game.happytime(); } catch (e) { console.warn(e); }
    }
  }

  async showMidgameAd(callbacks = {}) {
    if (this.isNative && this.admobPlugin) {
      try {
        SoundManager.muteForAd(true);
        if (callbacks.adStarted) callbacks.adStarted();
        await this.admobPlugin.prepareInterstitial({
          adId: this.admobIds.interstitial,
          isTesting: ADMOB_CONFIG.isTesting
        });
        await this.admobPlugin.showInterstitial();
        SoundManager.muteForAd(false);
        if (callbacks.adFinished) callbacks.adFinished();
      } catch (e) {
        SoundManager.muteForAd(false);
        console.warn('[AdMob] Interstitial error:', e);
        if (callbacks.adError) callbacks.adError(e);
      }
      return;
    }

    if (this.isInitialized && this.sdk?.ad) {
      this.sdk.ad.requestAd('midgame', {
        adStarted: () => {
          SoundManager.muteForAd(true);
          if (callbacks.adStarted) callbacks.adStarted();
        },
        adFinished: () => {
          SoundManager.muteForAd(false);
          if (callbacks.adFinished) callbacks.adFinished();
        },
        adError: (error) => {
          SoundManager.muteForAd(false);
          console.warn('[CrazyGames SDK v3] Midgame ad error:', error);
          if (callbacks.adError) callbacks.adError(error);
        }
      });
    } else {
      if (callbacks.adStarted) callbacks.adStarted();
      setTimeout(() => {
        if (callbacks.adFinished) callbacks.adFinished();
      }, 500);
    }
  }

  async showRewardedAd(callbacks = {}) {
    if (this.isNative && this.admobPlugin) {
      let rewardEarned = false;
      let rewardedListener = null;
      let dismissedListener = null;
      try {
        SoundManager.muteForAd(true);
        if (callbacks.adStarted) callbacks.adStarted();

        rewardedListener = await this.admobPlugin.addListener('onRewarded', () => {
          rewardEarned = true;
        });
        dismissedListener = await this.admobPlugin.addListener('onDismissed', () => {
          if (rewardedListener) rewardedListener.remove();
          if (dismissedListener) dismissedListener.remove();
          SoundManager.muteForAd(false);
          if (rewardEarned) {
            if (callbacks.adFinished) callbacks.adFinished();
          } else if (callbacks.adError) {
            callbacks.adError(new Error('Rewarded ad dismissed before reward'));
          }
        });

        await this.admobPlugin.prepareRewardVideoAd({
          adId: this.admobIds.rewarded,
          isTesting: ADMOB_CONFIG.isTesting
        });
        await this.admobPlugin.showRewardVideoAd();
      } catch (e) {
        if (rewardedListener) rewardedListener.remove();
        if (dismissedListener) dismissedListener.remove();
        SoundManager.muteForAd(false);
        console.warn('[AdMob] Rewarded error, using graceful fallback:', e);
        if (callbacks.adFinished) callbacks.adFinished();
      }
      return;
    }

    if (this.isInitialized && this.sdk?.ad) {
      this.sdk.ad.requestAd('rewarded', {
        adStarted: () => {
          SoundManager.muteForAd(true);
          if (callbacks.adStarted) callbacks.adStarted();
        },
        adFinished: () => {
          SoundManager.muteForAd(false);
          if (callbacks.adFinished) callbacks.adFinished();
        },
        adError: (error) => {
          SoundManager.muteForAd(false);
          console.warn('[CrazyGames SDK v3] Rewarded ad error:', error);
          if (callbacks.adError) callbacks.adError(error);
        }
      });
    } else {
      if (callbacks.adStarted) callbacks.adStarted();
      setTimeout(() => {
        if (callbacks.adFinished) callbacks.adFinished();
      }, 600);
    }
  }

  recordDeath() {
    this.deathCount++;
    return this.deathCount % 3 === 0;
  }
}

/* ==========================================================================
   2. PROCEDURAL WEB AUDIO (PENTATONIC CARILLONS & WOOD IMPACTS)
   ========================================================================== */
class AudioManager {
  constructor() {
    this.ctx = null;
    this.isMuted = false;
    this.isAdMuted = false;
    this.masterGain = null;
    this.stretchOsc = null;
    this.stretchGain = null;
    this.bgmTimer = null;
    
    // Japanese Pentatonic Insen/Hirajoshi notes (D, Eb, G, A, Bb, D)
    this.pentatonicScale = [293.66, 311.13, 392.00, 440.00, 466.16, 587.33, 622.25, 783.99, 880.00, 932.33, 1174.66];
  }

  initAudioContext() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(0.75, this.ctx.currentTime);
      this.masterGain.connect(this.ctx.destination);
    }
  }

  ensureContext() {
    if (!this.ctx) this.initAudioContext();
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  toggleMute() {
    this.isMuted = !this.isMuted;
    this.updateGain();
    return this.isMuted;
  }

  muteForAd(state) {
    this.isAdMuted = state;
    this.updateGain();
  }

  updateGain() {
    if (!this.masterGain || !this.ctx) return;
    const target = (this.isMuted || this.isAdMuted) ? 0 : 0.75;
    this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.05);
  }

  startBambooStretch() {
    if (this.isMuted || !this.ctx) return;
    this.ensureContext();
    if (this.stretchOsc) return;

    try {
      this.stretchOsc = this.ctx.createOscillator();
      this.stretchGain = this.ctx.createGain();

      this.stretchOsc.type = 'triangle';
      this.stretchOsc.frequency.setValueAtTime(150, this.ctx.currentTime);
      this.stretchGain.gain.setValueAtTime(0.01, this.ctx.currentTime);
      this.stretchGain.gain.linearRampToValueAtTime(0.24, this.ctx.currentTime + 0.1);

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(650, this.ctx.currentTime);

      this.stretchOsc.connect(filter);
      filter.connect(this.stretchGain);
      this.stretchGain.connect(this.masterGain);

      this.stretchOsc.start();
    } catch (e) {
      console.warn(e);
    }
  }

  updateBambooStretch(progressRatio) {
    if (!this.stretchOsc || !this.ctx) return;
    const targetFreq = 150 + Math.min(progressRatio, 3.2) * 175;
    this.stretchOsc.frequency.setTargetAtTime(targetFreq, this.ctx.currentTime, 0.05);
  }

  stopBambooStretch() {
    if (!this.stretchOsc || !this.ctx) return;
    try {
      this.stretchGain.gain.linearRampToValueAtTime(0.001, this.ctx.currentTime + 0.08);
      setTimeout(() => {
        if (this.stretchOsc) {
          try { this.stretchOsc.stop(); } catch(e){}
          this.stretchOsc.disconnect();
          this.stretchOsc = null;
        }
      }, 90);
    } catch (e) {
      this.stretchOsc = null;
    }
  }

  playBambooFall() {
    if (this.isMuted || !this.ctx) return;
    this.ensureContext();
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(75, this.ctx.currentTime + 0.3);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(750, this.ctx.currentTime);

    gain.gain.setValueAtTime(0.3, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.3);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    osc.start();
    osc.stop(this.ctx.currentTime + 0.32);
  }

  playBambooHit(isPerfect = false) {
    if (this.isMuted || !this.ctx) return;
    this.ensureContext();

    // Resonant wooden thud
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isPerfect ? 220 : 180, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(40, this.ctx.currentTime + 0.2);

    gain.gain.setValueAtTime(0.85, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.22);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.24);

    // Sharp bamboo crack snap
    const click = this.ctx.createOscillator();
    const clickGain = this.ctx.createGain();
    click.type = 'square';
    click.frequency.setValueAtTime(520, this.ctx.currentTime);
    clickGain.gain.setValueAtTime(0.18, this.ctx.currentTime);
    clickGain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.05);

    click.connect(clickGain);
    clickGain.connect(this.masterGain);
    click.start();
    click.stop(this.ctx.currentTime + 0.06);
  }

  playPerfectChime(comboLevel = 1) {
    if (this.isMuted || !this.ctx) return;
    this.ensureContext();

    const scaleLen = this.pentatonicScale.length;
    const baseIdx = Math.min((comboLevel - 1) * 2, scaleLen - 3);
    const chord = [
      this.pentatonicScale[baseIdx],
      this.pentatonicScale[baseIdx + 1],
      this.pentatonicScale[Math.min(baseIdx + 2, scaleLen - 1)]
    ];

    chord.forEach((freq, idx) => {
      const startTime = this.ctx.currentTime + idx * 0.065;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, startTime);

      gain.gain.setValueAtTime(0.4, startTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.65);

      osc.connect(gain);
      gain.connect(this.masterGain);

      osc.start(startTime);
      osc.stop(startTime + 0.7);
    });
  }

  playFlip() {
    if (this.isMuted || !this.ctx) return;
    this.ensureContext();

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(560, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(240, this.ctx.currentTime + 0.12);

    gain.gain.setValueAtTime(0.24, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.12);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.14);
  }

  playFireflyCollect() {
    if (this.isMuted || !this.ctx) return;
    this.ensureContext();

    [932.33, 1396.91].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, this.ctx.currentTime + i * 0.05);
      gain.gain.setValueAtTime(0.25, this.ctx.currentTime + i * 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + i * 0.05 + 0.38);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(this.ctx.currentTime + i * 0.05);
      osc.stop(this.ctx.currentTime + i * 0.05 + 0.4);
    });
  }

  playCliffBonk() {
    if (this.isMuted || !this.ctx) return;
    this.ensureContext();

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(35, this.ctx.currentTime + 0.22);

    gain.gain.setValueAtTime(0.5, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.25);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.26);
  }

  playWaterSplash() {
    if (this.isMuted || !this.ctx) return;
    this.ensureContext();

    const bufferSize = this.ctx.sampleRate * 0.45;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (this.ctx.sampleRate * 0.09));
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(650, this.ctx.currentTime);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.4, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.42);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    noise.start();
  }

  startAmbientMusic() {
    if (this.bgmTimer) return;

    const playZenTone = () => {
      if (!this.isMuted && !this.isAdMuted && this.ctx && this.ctx.state === 'running') {
        const rootNotes = [220.00, 293.66, 329.63, 440.00];
        const freq = rootNotes[Math.floor(Math.random() * rootNotes.length)];

        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, this.ctx.currentTime);

        gain.gain.setValueAtTime(0.065, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + 2.5);

        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start();
        osc.stop(this.ctx.currentTime + 2.6);
      }

      const nextDelay = 1900 + Math.random() * 2300;
      this.bgmTimer = setTimeout(playZenTone, nextDelay);
    };

    playZenTone();
  }
}

const SoundManager = new AudioManager();
const CrazyGames = new CrazyGamesManager();

/* ==========================================================================
   3. SKINS CATALOG & PERSISTENCE
   ========================================================================== */
const SKINS_CATALOG = [
  {
    id: 'classic_paper',
    name: 'Classic Paper',
    cost: 0,
    desc: 'Traditional oval chōchin lantern with ribbed bamboo washi and warm amber glow.',
    lanternColor: '#F5C26B',
    haloColor: 'rgba(245, 194, 107, 0.55)',
    cardGlow: 'rgba(245, 194, 107, 0.4)',
    capeColor: '#C43838',
    svgEmblem: `<svg class="skin-emblem-svg" viewBox="0 0 64 64" fill="none">
      <ellipse cx="32" cy="10" rx="9" ry="3" fill="#212121" stroke="#FFD54F" stroke-width="1"/>
      <ellipse cx="32" cy="32" rx="16" ry="20" fill="url(#grad-classic-body)" stroke="#C67100" stroke-width="1.5"/>
      <path d="M18 24h28M16 32h32M18 40h28" stroke="#8D4F00" stroke-width="1.2" stroke-linecap="round"/>
      <ellipse cx="32" cy="52" rx="9" ry="3" fill="#212121" stroke="#FFD54F" stroke-width="1"/>
      <path d="M32 55v7M30 62h4" stroke="#D32F2F" stroke-width="2" stroke-linecap="round"/>
      <circle cx="32" cy="32" r="6" fill="#FFF9C4" filter="drop-shadow(0 0 4px #FFE082)"/>
      <defs>
        <radialGradient id="grad-classic-body" cx="50%" cy="40%" r="55%">
          <stop offset="0%" stop-color="#FFF9C4"/>
          <stop offset="40%" stop-color="#FFD54F"/>
          <stop offset="100%" stop-color="#FF8F00"/>
        </radialGradient>
      </defs>
    </svg>`
  },
  {
    id: 'crimson_torii',
    name: 'Crimson Torii',
    cost: 50,
    desc: 'Lacquered vermilion shrine gateway channeling the sacred protective spirits.',
    lanternColor: '#FF5722',
    haloColor: 'rgba(255, 87, 34, 0.6)',
    cardGlow: 'rgba(230, 74, 25, 0.45)',
    capeColor: '#B71C1C',
    svgEmblem: `<svg class="skin-emblem-svg" viewBox="0 0 64 64" fill="none">
      <path d="M8 16c14-5 34-5 48 0l2 4c-16-4-36-4-52 0l2-4z" fill="#212121" stroke="#FFAB91" stroke-width="1"/>
      <path d="M12 24h40v4H12z" fill="#D32F2F" stroke="#B71C1C" stroke-width="1"/>
      <rect x="29" y="18" width="6" height="8" rx="1" fill="#FFD54F" stroke="#212121" stroke-width="1"/>
      <path d="M19 22v32M45 22v32" stroke="#D32F2F" stroke-width="5" stroke-linecap="round"/>
      <path d="M16 54h6M42 54h6" stroke="#212121" stroke-width="3" stroke-linecap="round"/>
      <circle cx="32" cy="38" r="4.5" fill="#FFE082" filter="drop-shadow(0 0 5px #FF5722)"/>
    </svg>`
  },
  {
    id: 'jade_bamboo',
    name: 'Jade Bamboo',
    cost: 100,
    desc: 'Three bevel-carved stalks of imperial green jade emitting spectral vitality.',
    lanternColor: '#4CAF50',
    haloColor: 'rgba(76, 175, 80, 0.6)',
    cardGlow: 'rgba(76, 175, 80, 0.45)',
    capeColor: '#1B5E20',
    svgEmblem: `<svg class="skin-emblem-svg" viewBox="0 0 64 64" fill="none">
      <!-- Left Stalk -->
      <path d="M17 26l7-7v35h-7z" fill="#43A047" stroke="#1B5E20" stroke-width="1.2"/>
      <line x1="17" y1="38" x2="24" y2="38" stroke="#A5D6A7" stroke-width="1.5"/>
      <!-- Center High Stalk -->
      <path d="M28 16l8-9v47h-8z" fill="#66BB6A" stroke="#1B5E20" stroke-width="1.2"/>
      <line x1="28" y1="30" x2="36" y2="30" stroke="#C8E6C9" stroke-width="1.5"/>
      <line x1="28" y1="44" x2="36" y2="44" stroke="#C8E6C9" stroke-width="1.5"/>
      <!-- Right Stalk -->
      <path d="M40 22l7-7v39h-7z" fill="#43A047" stroke="#1B5E20" stroke-width="1.2"/>
      <line x1="40" y1="36" x2="47" y2="36" stroke="#A5D6A7" stroke-width="1.5"/>
      <!-- Side Leaves -->
      <path d="M16 28c-6-1-10-6-10-6s4 7 10 8z" fill="#81C784"/>
      <path d="M48 24c6-1 10-6 10-6s-4 7-10 8z" fill="#81C784"/>
      <circle cx="32" cy="22" r="3" fill="#E8F5E9" filter="drop-shadow(0 0 6px #66BB6A)"/>
    </svg>`
  },
  {
    id: 'kitsune_mask',
    name: 'Kitsune Mask',
    cost: 175,
    desc: 'Porcelain fox spirit mask painted in crimson with piercing golden eyes.',
    lanternColor: '#42A5F5',
    haloColor: 'rgba(66, 165, 245, 0.65)',
    cardGlow: 'rgba(66, 165, 245, 0.45)',
    capeColor: '#1A237E',
    svgEmblem: `<svg class="skin-emblem-svg" viewBox="0 0 64 64" fill="none">
      <!-- Ears -->
      <polygon points="14,24 22,8 28,22" fill="#D32F2F"/>
      <polygon points="50,24 42,8 36,22" fill="#D32F2F"/>
      <polygon points="17,23 22,12 26,22" fill="#FAFAFA"/>
      <polygon points="47,23 42,12 38,22" fill="#FAFAFA"/>
      <!-- Face Mask Base -->
      <path d="M16 26c0-6 7-10 16-10s16 4 16 10c0 14-8 26-16 28-8-2-16-14-16-28z" fill="#FAFAFA" stroke="#E0E0E0" stroke-width="1.5"/>
      <!-- Red Face Paint Markings -->
      <path d="M22 28c2 4 4 4 6 0M42 28c-2 4-4 4-6 0" stroke="#D32F2F" stroke-width="2" stroke-linecap="round"/>
      <path d="M20 38c4 1 6-2 8-5M44 38c-4 1-6-2-8-5" stroke="#D32F2F" stroke-width="2" stroke-linecap="round"/>
      <!-- Eyes -->
      <ellipse cx="25" cy="32" rx="3.5" ry="1.8" fill="#FFD700" stroke="#212121" stroke-width="1"/>
      <ellipse cx="39" cy="32" rx="3.5" ry="1.8" fill="#FFD700" stroke="#212121" stroke-width="1"/>
      <!-- Nose & Mouth -->
      <circle cx="32" cy="46" r="1.8" fill="#212121"/>
      <line x1="32" y1="48" x2="32" y2="51" stroke="#212121" stroke-width="1.2"/>
    </svg>`
  },
  {
    id: 'moon_spirit',
    name: 'Moon Spirit',
    cost: 250,
    desc: 'Luminescent crescent of pure celestial silver accompanied by twilight stars.',
    lanternColor: '#E0F7FA',
    haloColor: 'rgba(224, 247, 250, 0.75)',
    cardGlow: 'rgba(128, 222, 234, 0.5)',
    capeColor: '#37474F',
    svgEmblem: `<svg class="skin-emblem-svg" viewBox="0 0 64 64" fill="none">
      <!-- Silver Crescent Moon -->
      <path d="M38 10a22 22 0 1 0 12 38 20 20 0 1 1-12-38z" fill="url(#grad-moon)" stroke="#B0BEC5" stroke-width="1.2" filter="drop-shadow(0 0 6px rgba(178, 235, 242, 0.6))"/>
      <!-- Sparkling Stars -->
      <path d="M48 16l1.5 4 4 1.5-4 1.5-1.5 4-1.5-4-4-1.5 4-1.5z" fill="#FFF9C4"/>
      <path d="M18 42l1 2.5 2.5 1-2.5 1-1 2.5-1-2.5-2.5-1 2.5-1z" fill="#E0F7FA"/>
      <path d="M46 38l1 2 2 1-2 1-1 2-1-2-2-1 2-1z" fill="#FFFFFF"/>
      <defs>
        <linearGradient id="grad-moon" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#FFFFFF"/>
          <stop offset="60%" stop-color="#CFD8DC"/>
          <stop offset="100%" stop-color="#90A4AE"/>
        </linearGradient>
      </defs>
    </svg>`
  },
  {
    id: 'golden_dragon',
    name: 'Golden Dragon',
    cost: 400,
    desc: 'Imperial golden crest etched with the coiled celestial dragon of eternity.',
    lanternColor: '#FFD700',
    haloColor: 'rgba(255, 215, 0, 0.8)',
    cardGlow: 'rgba(255, 215, 0, 0.55)',
    capeColor: '#E65100',
    svgEmblem: `<svg class="skin-emblem-svg" viewBox="0 0 64 64" fill="none">
      <!-- Golden Medallion Base -->
      <circle cx="32" cy="32" r="24" fill="url(#grad-dragon-gold)" stroke="#FFD54F" stroke-width="2" filter="drop-shadow(0 0 8px rgba(255, 193, 7, 0.6))"/>
      <circle cx="32" cy="32" r="21" fill="none" stroke="#FFE082" stroke-width="1" stroke-dasharray="3 2"/>
      <!-- Stylized Coiled Dragon Silhouette -->
      <path d="M32 15c-6 0-11 4-10 10 1 5 7 6 11 5 4-1 6-4 4-7-2-2-6-2-6 1 0 1 1 2 2 2" stroke="#5D4037" stroke-width="2" stroke-linecap="round"/>
      <path d="M22 25c-4 5-3 12 2 16 5 4 14 3 17-2 3-5 1-10-3-12-3-2-8-1-9 2" stroke="#BF360C" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M25 41c3 4 10 5 15 2 4-3 5-9 2-13" stroke="#E65100" stroke-width="2" stroke-linecap="round"/>
      <!-- Flaming Pearl Center -->
      <circle cx="32" cy="32" r="4.5" fill="#FFF9C4" stroke="#FF6F00" stroke-width="1.2"/>
      <path d="M32 25l1 3M32 39l-1-3M25 32l3-1M39 32l-3 1" stroke="#FFA000" stroke-width="1.2"/>
      <defs>
        <radialGradient id="grad-dragon-gold" cx="40%" cy="35%" r="60%">
          <stop offset="0%" stop-color="#FFF59D"/>
          <stop offset="45%" stop-color="#FFD54F"/>
          <stop offset="100%" stop-color="#FF8F00"/>
        </radialGradient>
      </defs>
    </svg>`
  }
];

class StorageManager {
  static PREFIX = 'azlay_lantern_';

  static getHighScore() {
    return parseInt(localStorage.getItem(this.PREFIX + 'highscore') || '0', 10);
  }

  static setHighScore(val) {
    localStorage.setItem(this.PREFIX + 'highscore', val.toString());
  }

  static getFireflies() {
    return parseInt(localStorage.getItem(this.PREFIX + 'fireflies') || '0', 10);
  }

  static setFireflies(val) {
    localStorage.setItem(this.PREFIX + 'fireflies', val.toString());
  }

  static addFireflies(amount) {
    const total = this.getFireflies() + amount;
    this.setFireflies(total);
    return total;
  }

  static getUnlockedSkins() {
    try {
      const data = localStorage.getItem(this.PREFIX + 'skins');
      if (data) return JSON.parse(data);
    } catch(e){}
    return ['classic_paper'];
  }

  static unlockSkin(skinId) {
    const unlocked = this.getUnlockedSkins();
    if (!unlocked.includes(skinId)) {
      unlocked.push(skinId);
      localStorage.setItem(this.PREFIX + 'skins', JSON.stringify(unlocked));
    }
  }

  static getSelectedSkin() {
    return localStorage.getItem(this.PREFIX + 'selected_skin') || 'classic_paper';
  }

  static setSelectedSkin(skinId) {
    localStorage.setItem(this.PREFIX + 'selected_skin', skinId);
  }

  static hasSeenTutorial() {
    return localStorage.getItem(this.PREFIX + 'tut_seen') === 'true';
  }

  static setTutorialSeen() {
    localStorage.setItem(this.PREFIX + 'tut_seen', 'true');
  }

  static getDeaths() {
    return parseInt(localStorage.getItem(this.PREFIX + 'deaths') || '0', 10);
  }

  static incrementDeaths() {
    const total = this.getDeaths() + 1;
    localStorage.setItem(this.PREFIX + 'deaths', total.toString());
    return total;
  }
}

/* ==========================================================================
   4. GAME CONSTANTS & STATE MACHINE
   ========================================================================== */
const STATES = {
  MENU: 'MENU',
  READY_TO_STRETCH: 'READY_TO_STRETCH',
  STRETCHING: 'STRETCHING',
  FALLING: 'FALLING',
  WALKING: 'WALKING',
  FALLING_WATER: 'FALLING_WATER',
  REVIVE_OFFER: 'REVIVE_OFFER',
  GAMEOVER: 'GAMEOVER'
};

const CONFIG = {
  PILLAR_MIN_WIDTH: 65,
  PILLAR_MAX_WIDTH: 115,
  PILLAR_MIN_GAP: 75,
  PILLAR_MAX_GAP: 240,
  LOTUS_ZONE_WIDTH: 24,
  STRETCH_SPEED: 270, // px per sec
  WALK_SPEED: 185, // px per sec
  ROTATION_SPEED: 4.8, // rad per sec
  WATER_LEVEL_Y_OFFSET: 140,
  GRAVITY: 980
};

/* ==========================================================================
   5. GAME ENGINE
   ========================================================================== */
class LanternBridgeGame {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.ctx = this.canvas.getContext('2d');

    // UI Elements
    this.hud = document.getElementById('hud');
    this.hudScore = document.getElementById('hud-score');
    this.hudFireflies = document.getElementById('hud-fireflies');
    this.hudDeaths = document.getElementById('hud-deaths');
    this.comboBadge = document.getElementById('combo-badge');
    this.comboCount = document.getElementById('combo-count');

    this.menuScreen = document.getElementById('menu-screen');
    this.menuBestScore = document.getElementById('menu-best-score');
    this.menuDeaths = document.getElementById('menu-deaths');

    this.tutOverlay = document.getElementById('tutorial-overlay');
    this.modalRevive = document.getElementById('modal-revive');
    this.reviveCountdownNum = document.getElementById('revive-countdown-num');
    this.reviveRingProgress = document.getElementById('revive-ring-progress');

    this.gameoverScreen = document.getElementById('gameover-screen');
    this.goScore = document.getElementById('go-score');
    this.goBest = document.getElementById('go-best');
    this.goDeaths = document.getElementById('go-deaths');
    this.goNewRecord = document.getElementById('go-new-record');
    this.goFireflies = document.getElementById('go-fireflies');
    this.btnDoubleFireflies = document.getElementById('btn-double-fireflies');

    this.shopScreen = document.getElementById('shop-screen');
    this.skinsGrid = document.getElementById('skins-grid');
    this.shopFireflies = document.getElementById('shop-fireflies');

    // State Variables
    this.state = STATES.MENU;
    this.score = 0;
    this.highScore = StorageManager.getHighScore();
    this.totalFireflies = StorageManager.getFireflies();
    this.totalDeaths = StorageManager.getDeaths();
    this.sessionFireflies = 0;
    this.combo = 0;
    this.hasUsedReviveInRun = false;
    this.doubleFirefliesClaimed = false;

    // View & Camera (Cap DPR on mobile touch devices for smooth 60 FPS)
    const isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, isTouchDevice ? 1.75 : 2);
    this.cameraX = 0;
    this.targetCameraX = 0;

    // Offscreen Caches for 60 FPS Mobile Performance
    this.bgCacheCanvas = document.createElement('canvas');
    this.bgCacheCtx = this.bgCacheCanvas.getContext('2d');
    this.glowSprites = new Map();
    this.maxParticles = 90;

    // Screen Shake
    this.screenShakeTime = 0;
    this.screenShakeMagnitude = 0;

    // Entities
    this.pillars = [];
    this.bridge = null;
    this.spirit = null;
    this.particles = [];
    this.floatingTexts = [];
    this.bgPetals = [];
    this.bgFireflies = [];
    this.underBridgeFireflies = [];

    // Revive
    this.reviveTimer = null;

    // Time & Input
    this.lastTime = performance.now();
    this.isInputPressed = false;

    // Skin
    this.selectedSkinId = StorageManager.getSelectedSkin();
    this.currentSkin = SKINS_CATALOG.find(s => s.id === this.selectedSkinId) || SKINS_CATALOG[0];

    this.init();
  }

  init() {
    this.setupResize();
    this.initAtmosphereParticles();
    this.bindEvents();
    this.menuBestScore.textContent = this.highScore;
    if (this.menuDeaths) this.menuDeaths.textContent = this.totalDeaths;
    this.updateHUD();
    this.renderShop();

    SoundManager.startAmbientMusic();
    requestAnimationFrame((t) => this.loop(t));
  }

  setupResize() {
    const resize = () => {
      const oldHeight = this.height;
      const isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
      this.dpr = Math.min(window.devicePixelRatio || 1, isTouchDevice ? 1.75 : 2);
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.canvas.width = Math.floor(this.width * this.dpr);
      this.canvas.height = Math.floor(this.height * this.dpr);
      this.ctx.setTransform(1, 0, 0, 1, 0, 0);
      this.ctx.scale(this.dpr, this.dpr);

      this.buildBackgroundCache();

      if (oldHeight && this.pillars.length > 0) {
        const dy = this.height - oldHeight;
        this.pillars.forEach(p => {
          p.y += dy;
          p.baseY += dy;
        });
        if (this.spirit) this.spirit.y += dy;
        if (this.bridge) this.bridge.pivotY += dy;
        this.underBridgeFireflies.forEach(f => { f.y += dy; });
        this.bgFireflies.forEach(f => { f.y += dy; });
      }

      if (this.pillars.length > 0 && (this.state === STATES.MENU || this.state === STATES.READY_TO_STRETCH)) {
        const p0 = this.pillars[0];
        this.targetCameraX = (p0.x + p0.width) - this.getScreenPivotX();
        this.cameraX = this.targetCameraX;
        if (this.pillars[1]) {
          const maxRight = this.cameraX + this.width - 20;
          if (this.pillars[1].x + this.pillars[1].width > maxRight) {
            this.pillars[1].x = Math.max(p0.x + p0.width + 45, maxRight - this.pillars[1].width);
          }
        }
      }
    };
    window.addEventListener('resize', resize);
    resize();

    // Pause audio cleanly, prevent dt spikes, and re-acquire Wake Lock when returning
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        SoundManager.muteForAd(true);
        if (this.state === STATES.STRETCHING) {
          this.handleInputUp();
        }
      } else {
        SoundManager.muteForAd(false);
        this.lastTime = performance.now();
        if (WakeLockManager.enabled) {
          WakeLockManager.acquire();
        }
      }
    });
  }

  getGlowSprite(color, radius) {
    const key = `${color}_${radius}`;
    let sprite = this.glowSprites.get(key);
    if (sprite) return sprite;

    const size = radius * 2;
    sprite = document.createElement('canvas');
    sprite.width = size;
    sprite.height = size;
    const sCtx = sprite.getContext('2d');
    const grad = sCtx.createRadialGradient(radius, radius, 1, radius, radius, radius);
    grad.addColorStop(0, color);
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    sCtx.fillStyle = grad;
    sCtx.fillRect(0, 0, size, size);

    this.glowSprites.set(key, sprite);
    return sprite;
  }

  buildBackgroundCache() {
    this.bgCacheCanvas.width = Math.floor(this.width * this.dpr);
    this.bgCacheCanvas.height = Math.floor(this.height * this.dpr);
    const bCtx = this.bgCacheCtx;
    bCtx.setTransform(1, 0, 0, 1, 0, 0);
    bCtx.scale(this.dpr, this.dpr);

    this.drawSky(bCtx);
    this.drawMoon(bCtx);
    this.drawMountains(bCtx);
    this.drawStaticWater(bCtx);
    this.drawAtmosphereOverlay(bCtx);
  }

  initAtmosphereParticles() {
    this.bgPetals = [];
    for (let i = 0; i < 30; i++) {
      this.bgPetals.push({
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        size: 3 + Math.random() * 4.5,
        speedX: -0.4 - Math.random() * 0.9,
        speedY: 0.35 + Math.random() * 0.7,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.05
      });
    }

    this.bgFireflies = [];
    for (let i = 0; i < 22; i++) {
      this.bgFireflies.push({
        x: Math.random() * this.width,
        y: this.height - 180 + Math.random() * 120,
        size: 2 + Math.random() * 2.5,
        floatOffset: Math.random() * 10,
        speed: 0.7 + Math.random() * 0.8
      });
    }
  }

  bindEvents() {
    const onPointerDown = (e) => {
      // Don't trigger game input if tapping on UI buttons
      if (e.target.closest('button') || e.target.closest('.ui-screen:not(.hidden)') || !this.tutOverlay.classList.contains('hidden')) {
        return;
      }
      e.preventDefault();
      SoundManager.ensureContext();
      WakeLockManager.acquire();
      this.handleInputDown();
    };

    const onPointerUp = (e) => {
      if (this.state === STATES.STRETCHING) {
        this.handleInputUp();
      }
    };

    this.canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);

    document.getElementById('btn-audio-toggle').addEventListener('click', (e) => {
      e.stopPropagation();
      const muted = SoundManager.toggleMute();
      document.getElementById('icon-sound-on').classList.toggle('hidden', muted);
      document.getElementById('icon-sound-off').classList.toggle('hidden', !muted);
    });

    const btnHelpHud = document.getElementById('btn-hud-help');
    if (btnHelpHud) {
      btnHelpHud.addEventListener('click', (e) => {
        e.stopPropagation();
        this.openTutorial();
      });
    }

    const btnHelpMenu = document.getElementById('btn-menu-help');
    if (btnHelpMenu) {
      btnHelpMenu.addEventListener('click', (e) => {
        e.stopPropagation();
        this.openTutorial();
      });
    }

    const btnFs = document.getElementById('btn-fullscreen-toggle');
    const iconFsEnter = document.getElementById('icon-fs-enter');
    const iconFsExit = document.getElementById('icon-fs-exit');
    const canWebFs = !CrazyGames.isNative && Boolean(document.documentElement.requestFullscreen && document.fullscreenEnabled);
    if (btnFs && canWebFs) {
      btnFs.classList.remove('hidden');
      const syncFsIcons = () => {
        const isFs = Boolean(document.fullscreenElement);
        if (iconFsEnter) iconFsEnter.classList.toggle('hidden', isFs);
        if (iconFsExit) iconFsExit.classList.toggle('hidden', !isFs);
      };
      btnFs.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!document.fullscreenElement) {
          document.documentElement.requestFullscreen().catch(() => {});
        } else {
          document.exitFullscreen().catch(() => {});
        }
      });
      document.addEventListener('fullscreenchange', syncFsIcons);
      syncFsIcons();
    }

    document.getElementById('btn-play').addEventListener('click', () => {
      if (!CrazyGames.isNative && document.fullscreenEnabled && !document.fullscreenElement && document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen().catch(() => {});
      }
      this.startNewGame();
    });

    document.getElementById('btn-open-shop').addEventListener('click', () => {
      this.openShop();
    });

    document.getElementById('btn-close-shop').addEventListener('click', () => {
      this.closeShop();
    });

    // Shop +25 Fireflies Rewarded Ad
    const btnShopAd = document.getElementById('btn-shop-ad-fireflies');
    if (btnShopAd) {
      btnShopAd.addEventListener('click', (e) => {
        e.stopPropagation();
        CrazyGames.showRewardedAd({
          adFinished: () => {
            const reward = 25;
            this.totalFireflies = StorageManager.addFireflies(reward);
            this.shopFireflies.textContent = this.totalFireflies;
            this.updateHUD();
            this.renderShop();
            SoundManager.playFireflyCollect();
            this.spawnFireworks(this.width / 2, this.height / 3);
          },
          adError: (err) => {
            console.warn('Rewarded ad failed or blocked', err);
          }
        });
      });
    }

    document.getElementById('btn-close-tut').addEventListener('click', () => {
      this.tutOverlay.classList.add('hidden');
      StorageManager.setTutorialSeen();
      this.lastTime = performance.now();
    });

    document.getElementById('btn-revive-ad').addEventListener('click', () => {
      this.cancelReviveCountdown();
      CrazyGames.showRewardedAd({
        adFinished: () => this.applyRevive(),
        adError: () => this.applyRevive()
      });
    });

    document.getElementById('btn-skip-revive').addEventListener('click', () => {
      this.cancelReviveCountdown();
      this.showGameOver();
    });

    document.getElementById('btn-retry').addEventListener('click', () => {
      this.startNewGame();
    });

    document.getElementById('btn-go-shop').addEventListener('click', () => {
      this.gameoverScreen.classList.add('hidden');
      this.openShop();
    });

    document.getElementById('btn-go-menu').addEventListener('click', () => {
      this.gameoverScreen.classList.add('hidden');
      this.openMenu();
    });

    this.btnDoubleFireflies.addEventListener('click', () => {
      if (this.doubleFirefliesClaimed) return;
      CrazyGames.showRewardedAd({
        adFinished: () => {
          this.doubleFirefliesClaimed = true;
          this.btnDoubleFireflies.classList.add('hidden');
          const bonus = this.sessionFireflies;
          this.sessionFireflies *= 2;
          this.totalFireflies = StorageManager.addFireflies(bonus);
          this.goFireflies.textContent = this.sessionFireflies;
          this.updateHUD();
          this.spawnFireworks(this.width / 2, this.height / 2);
        }
      });
    });
  }

  /* ==========================================================================
     LIFECYCLE & WORLD MANAGEMENT
     ========================================================================== */
  openMenu() {
    this.state = STATES.MENU;
    this.menuScreen.classList.remove('hidden');
    this.hud.classList.add('hidden');
    this.gameoverScreen.classList.add('hidden');
    this.menuBestScore.textContent = this.highScore;
    if (this.menuDeaths) this.menuDeaths.textContent = this.totalDeaths;
    this.resetWorld();
  }

  openShop() {
    this.shopFireflies.textContent = this.totalFireflies;
    this.shopScreen.classList.remove('hidden');
    this.renderShop();
  }

  openTutorial() {
    if (this.state === STATES.STRETCHING) {
      this.isInputPressed = false;
      this.bridge = null;
      this.state = STATES.READY_TO_STRETCH;
      SoundManager.stopBambooStretch();
    }
    this.tutOverlay.classList.remove('hidden');
  }

  closeShop() {
    this.shopScreen.classList.add('hidden');
    if (this.state === STATES.MENU) {
      this.menuScreen.classList.remove('hidden');
    } else {
      this.gameoverScreen.classList.remove('hidden');
    }
  }

  startNewGame() {
    this.menuScreen.classList.add('hidden');
    this.gameoverScreen.classList.add('hidden');
    this.hud.classList.remove('hidden');

    this.score = 0;
    this.sessionFireflies = 0;
    this.combo = 0;
    this.pendingPoints = 0;
    this.hasUsedReviveInRun = false;
    this.doubleFirefliesClaimed = false;
    this.btnDoubleFireflies.classList.remove('hidden');

    this.hideComboBadge();
    this.updateHUD();
    this.resetWorld();

    WakeLockManager.acquire();
    CrazyGames.gameplayStart();

    if (!StorageManager.hasSeenTutorial()) {
      this.tutOverlay.classList.remove('hidden');
    }

    this.state = STATES.READY_TO_STRETCH;
  }

  getWaterOffset() {
    return Math.min(CONFIG.WATER_LEVEL_Y_OFFSET, Math.max(82, Math.round(this.height * 0.24)));
  }

  getBaseIslandAboveWater() {
    return Math.min(80, Math.max(48, Math.round(this.height * 0.14)));
  }

  getScreenPivotX() {
    // Anchor current island's right edge at ~25% of screen width so 75% ahead stays visible on phones
    return Math.round(Math.max(80, Math.min(240, this.width * 0.25)));
  }

  getMaxBridgeLength() {
    const p0 = this.pillars[0];
    const p1 = this.pillars[1];
    const pivotX = this.bridge ? this.bridge.pivotX : (p0 ? p0.x + p0.width : this.getScreenPivotX());
    const pivotY = this.bridge ? this.bridge.pivotY : (p0 ? p0.y : this.height * 0.7);
    const maxHorizontalInFrame = (this.cameraX + this.width - 18) - pivotX;
    const overshootPastTarget = p1 ? (p1.x + p1.width + 36) - pivotX : maxHorizontalInFrame;
    const maxAllowedHoriz = Math.min(maxHorizontalInFrame, overshootPastTarget);
    const maxVerticalInFrame = Math.max(130, pivotY - 24);
    return Math.max(95, Math.min(maxAllowedHoriz, maxVerticalInFrame));
  }

  resetWorld() {
    this.cameraX = 0;
    this.targetCameraX = 0;
    this.pillars = [];
    this.bridge = null;
    this.underBridgeFireflies = [];
    this.floatingTexts = [];
    this.particles = [];

    // Pillar 1 (Starting island anchored cleanly on the left)
    const screenPivotX = this.getScreenPivotX();
    const p1Width = Math.min(88, Math.max(54, Math.round(this.width * 0.2)));
    const p1X = Math.max(12, screenPivotX - p1Width);
    const p1Y = this.height - this.getWaterOffset() - this.getBaseIslandAboveWater();
    this.pillars.push({
      x: p1X,
      y: p1Y,
      width: p1Width,
      height: 400,
      hasLotus: false,
      isOscillating: false,
      baseY: p1Y,
      oscTime: 0,
      hasLantern: false
    });

    // Pillar 2
    this.spawnNextPillar(p1X + p1Width);

    // Traveler Ninja
    this.spirit = {
      x: p1X + p1Width - 22,
      y: p1Y,
      walkDistance: 0,
      onPillar: false,
      isFlipped: false,
      flipAnim: 0,
      walkSpeed: CONFIG.WALK_SPEED,
      velY: 0,
      hasBonked: false,
      hasSplashed: false,
      fallRot: 0,
      walkCycle: 0,
      blinkTimer: 2.0,
      isBlinking: false
    };
  }

  spawnNextPillar(lastRightX) {
    const screenPivotX = this.getScreenPivotX();
    const minW = Math.max(46, Math.min(CONFIG.PILLAR_MIN_WIDTH, Math.round(this.width * 0.14)));
    const maxW = Math.max(minW + 14, Math.min(CONFIG.PILLAR_MAX_WIDTH, Math.round(this.width * 0.23)));
    const width = minW + Math.random() * (maxW - minW);

    // Guarantee the entire target island AND a vertically/horizontally capped bamboo fit inside viewport
    const rightMargin = 22;
    const basePivotY = this.height - this.getWaterOffset() - this.getBaseIslandAboveWater();
    const maxHorizGap = Math.max(65, this.width - screenPivotX - width - rightMargin);
    const maxVertGap = Math.max(65, basePivotY - width - 34);
    const maxAllowedGap = Math.min(CONFIG.PILLAR_MAX_GAP, maxHorizGap, maxVertGap);
    const minGap = Math.min(CONFIG.PILLAR_MIN_GAP, Math.max(45, maxAllowedGap * 0.4));
    const gap = minGap + Math.random() * Math.max(10, maxAllowedGap - minGap);
    const x = lastRightX + gap;

    // Slight vertical terrain elevation difference (clamped so it never clips water/top)
    const maxShift = Math.min(22, Math.max(10, this.getBaseIslandAboveWater() * 0.35));
    const heightShift = Math.sin(this.pillars.length * 2.1) * maxShift;
    const baseY = basePivotY + heightShift;

    // Oscillation active after score >= 5
    const isOscillating = this.score >= 5 && Math.random() > 0.45;
    const oscSpeed = 1.3 + Math.random() * 1.4;
    const oscAmp = 15 + Math.random() * 12;

    this.pillars.push({
      x: x,
      y: baseY,
      width: width,
      height: 420,
      hasLotus: true,
      lotusWidth: CONFIG.LOTUS_ZONE_WIDTH,
      isOscillating: isOscillating,
      baseY: baseY,
      oscSpeed: oscSpeed,
      oscAmp: oscAmp,
      oscTime: Math.random() * Math.PI * 2,
      isLotusBlooming: false,
      bloomScale: 1,
      hasLantern: Math.random() > 0.55 // Authentic Japanese stone lantern (tōrō)
    });

    // Fireflies under the bridge gap for the reverse traversal twist!
    const fireflyCount = 1 + Math.floor(Math.random() * 3);
    const step = gap / (fireflyCount + 1);
    for (let i = 1; i <= fireflyCount; i++) {
      this.underBridgeFireflies.push({
        x: lastRightX + step * i,
        y: baseY + 32,
        collected: false,
        pulse: Math.random() * Math.PI * 2
      });
    }
  }

  /* ==========================================================================
     INPUT HANDLING (HOLD TO GROW, TAP TO FLIP)
     ========================================================================== */
  handleInputDown() {
    if (this.state === STATES.READY_TO_STRETCH) {
      this.state = STATES.STRETCHING;
      this.isInputPressed = true;
      const currentPillar = this.pillars[0];

      this.bridge = {
        pivotX: currentPillar.x + currentPillar.width,
        pivotY: currentPillar.y,
        length: 0,
        // Angle in radians: -Math.PI / 2 is straight up, 0 is horizontal right, Math.PI / 2 is down
        angle: -Math.PI / 2,
        landingAngle: null,
        isSuccessfulLanding: false,
        isFallingOff: false,
        hasImpacted: false
      };

      SoundManager.startBambooStretch();
    } else if (this.state === STATES.WALKING) {
      if (!this.spirit.hasBonked && !this.spirit.onPillar) {
        this.spirit.isFlipped = !this.spirit.isFlipped;
        SoundManager.playFlip();
        Haptics.light();
        this.spawnFlipSparks(this.spirit.x, this.spirit.y);
      }
    }
  }

  handleInputUp() {
    if (this.state === STATES.STRETCHING) {
      this.isInputPressed = false;
      this.state = STATES.FALLING;
      SoundManager.stopBambooStretch();
      SoundManager.playBambooFall();

      // COMPUTE EXACT CONTACT ANGLE & PREVENT FLOATING STICKS
      this.computeBridgeLandingPhysics();
    }
  }

  /**
   * EXACT MATHEMATICAL CONTACT PHYSICS:
   * Calculates contact point with the top surface of the target pillar.
   */
  computeBridgeLandingPhysics() {
    const currentPillar = this.pillars[0];
    const targetPillar = this.pillars[1];
    const L = this.bridge.length;

    const pivotX = this.bridge.pivotX;
    const pivotY = this.bridge.pivotY;

    const targetTopY = targetPillar.y;
    const targetLeftX = targetPillar.x;
    const targetRightX = targetPillar.x + targetPillar.width;

    const deltaY = targetTopY - pivotY;

    // Default angle for horizontal fall if target can't be reached
    let horizontalContactAngle = 0;
    if (L >= Math.abs(deltaY)) {
      horizontalContactAngle = Math.asin(deltaY / L);
    }

    // Tip position at the target height
    const tipX = pivotX + L * Math.cos(horizontalContactAngle);

    // Check if the tip falls on the horizontal top surface of the island
    if (L >= Math.abs(deltaY) && tipX >= targetLeftX && tipX <= targetRightX) {
      // SUCCESSFUL LANDING!
      this.bridge.isSuccessfulLanding = true;
      this.bridge.landingAngle = horizontalContactAngle;
      this.bridge.contactTipX = tipX;
      this.bridge.contactTipY = targetTopY;

      // Lock target pillar oscillation once the bridge lands on it
      targetPillar.isOscillating = false;

      // Check Lotus (Perfect) Zone
      const lotusCenter = targetLeftX + targetPillar.width / 2;
      this.bridge.isPerfect = Math.abs(tipX - lotusCenter) <= (targetPillar.lotusWidth / 2);
    } else {
      // MISSED: Bridge is too short or too long.
      // Too-short bridges fall horizontal (0); too-long bridges stop at target height if above/level.
      this.bridge.isSuccessfulLanding = false;
      this.bridge.landingAngle = (tipX > targetRightX && L >= Math.abs(deltaY)) ? horizontalContactAngle : 0;
      this.bridge.isFallingOff = false;
    }
  }

  /* ==========================================================================
     UPDATE CYCLE
     ========================================================================== */
  update(dt) {
    this.updateAtmosphere(dt);

    // Screen Shake Decay
    if (this.screenShakeTime > 0) {
      this.screenShakeTime -= dt;
      if (this.screenShakeTime <= 0) this.screenShakeMagnitude = 0;
    }

    // Snappy Camera Lerp so next island enters view immediately
    this.cameraX += (this.targetCameraX - this.cameraX) * (1 - Math.exp(-dt * 9.0));

    // Pillars Dynamic Oscillation
    this.pillars.forEach((p, idx) => {
      if (p.isOscillating) {
        p.oscTime += dt * p.oscSpeed;
        p.y = p.baseY + Math.sin(p.oscTime) * p.oscAmp;
        if (idx === 0 && this.bridge && this.state === STATES.STRETCHING) {
          this.bridge.pivotY = p.y;
        }
      }
      if (p.isLotusBlooming) {
        p.bloomScale += dt * 3.8;
        if (p.bloomScale > 2.6) p.isLotusBlooming = false;
      }
    });

    // State Machine
    switch (this.state) {
      case STATES.STRETCHING:
        if (this.bridge) {
          const maxLen = this.getMaxBridgeLength();
          if (this.bridge.length < maxLen) {
            this.bridge.length = Math.min(maxLen, this.bridge.length + CONFIG.STRETCH_SPEED * dt);
            this.bridge.maxStretchTimer = 0;
            this.bridge.isAtMaxLength = this.bridge.length >= maxLen;
          } else {
            this.bridge.length = maxLen;
            this.bridge.isAtMaxLength = true;
            this.bridge.maxStretchTimer = (this.bridge.maxStretchTimer || 0) + dt;
            if (this.bridge.maxStretchTimer >= 0.22) {
              this.handleInputUp();
              break;
            }
          }
          SoundManager.updateBambooStretch(this.bridge.length / 180);
        }
        break;

      case STATES.FALLING:
        this.updateBridgeFalling(dt);
        break;

      case STATES.WALKING:
        this.updateSpiritWalking(dt);
        break;

      case STATES.FALLING_WATER:
        this.updateFallingWater(dt);
        break;
    }

    // Update Particles (capped for mobile 60 FPS)
    if (this.particles.length > this.maxParticles) {
      this.particles.splice(0, this.particles.length - this.maxParticles);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
      pt.size *= (1 - dt * 0.9);
      if (pt.life <= 0 || pt.size <= 0.2) this.particles.splice(i, 1);
    }

    // Update Floating Text (+2 PERFECT!)
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y -= 45 * dt;
      ft.life -= dt;
      ft.scale = Math.min(1.3, ft.scale + dt * 2);
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }
  }

  updateBridgeFalling(dt) {
    if (!this.bridge) return;

    this.bridge.angle += CONFIG.ROTATION_SPEED * dt;

    // Both successful and missed bridges first swing down to the horizontal/target level
    if (this.bridge.angle >= this.bridge.landingAngle) {
      this.bridge.angle = this.bridge.landingAngle;
      this.triggerLandingImpact();
    }
  }

  triggerLandingImpact() {
    if (this.bridge.hasImpacted) return;
    this.bridge.hasImpacted = true;

    const targetPillar = this.pillars[1];
    const isPerfect = this.bridge.isPerfect;

    if (this.bridge.isSuccessfulLanding) {
      // 1. Screen Shake Juice
      this.screenShakeTime = 0.13;
      this.screenShakeMagnitude = isPerfect ? 6 : 4;

      // 2. Sound Impact & Haptics
      SoundManager.playBambooHit(isPerfect);
      if (isPerfect) {
        Haptics.heavy();
      } else {
        Haptics.medium();
      }

      // 3. Dust & Golden Wood Splinters
      this.spawnLandingImpactDust(this.bridge.contactTipX, this.bridge.contactTipY);

      if (isPerfect) {
        this.combo++;
        this.pendingPoints = 2;
        targetPillar.isLotusBlooming = true;
        targetPillar.bloomScale = 1;
        SoundManager.playPerfectChime(this.combo);
        this.showComboBadge(this.combo);
        this.spawnLotusPetalExplosion(this.bridge.contactTipX, this.bridge.contactTipY);
        this.addFloatingText(this.bridge.contactTipX, this.bridge.contactTipY - 30, '+2 PERFECT!', '#FFE875');
        CrazyGames.happytime();
      } else {
        this.combo = 0;
        this.pendingPoints = 1;
        this.hideComboBadge();
      }
    } else {
      // Bridge didn't land on solid rock: small hollow wood whoosh
      SoundManager.playBambooHit(false);
      this.combo = 0;
      this.pendingPoints = 0;
      this.hideComboBadge();
    }

    this.spirit.walkDistance = 0;
    this.spirit.onPillar = false;
    this.state = STATES.WALKING;
  }

  updateSpiritWalking(dt) {
    const targetPillar = this.pillars[1];
    const targetLeft = targetPillar.x;
    const targetRight = targetPillar.x + targetPillar.width;

    // Blink timer
    this.spirit.blinkTimer -= dt;
    if (this.spirit.blinkTimer <= 0) {
      this.spirit.isBlinking = !this.spirit.isBlinking;
      this.spirit.blinkTimer = this.spirit.isBlinking ? 0.15 : (2.5 + Math.random() * 2);
    }

    this.spirit.walkCycle += dt * 9;

    // Phase 2: Spirit has stepped off the bridge onto the flat top of the target pillar
    if (this.spirit.onPillar) {
      const restX = targetRight - 24;
      const dx = restX - this.spirit.x;
      const step = this.spirit.walkSpeed * dt;
      this.spirit.y = targetPillar.y;
      this.spirit.flipAnim = 0;
      if (Math.abs(dx) <= step) {
        this.spirit.x = restX;
        this.completeCrossing();
      } else {
        this.spirit.x += Math.sign(dx) * step;
      }
      return;
    }

    // Flip transition animation
    const targetFlip = this.spirit.isFlipped ? 1 : 0;
    this.spirit.flipAnim += (targetFlip - this.spirit.flipAnim) * (1 - Math.exp(-dt * 16));

    // Walk distance increment along the inclined bridge
    this.spirit.walkDistance += this.spirit.walkSpeed * dt;

    const angle = this.bridge.angle;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);

    // Coordinate along the inclined bamboo beam
    const currentDist = Math.min(this.spirit.walkDistance, this.bridge.length);
    const beamX = this.bridge.pivotX + currentDist * cosA;
    const beamY = this.bridge.pivotY + currentDist * sinA;

    // Perpendicular offset for reverse traversal under the bridge
    const normalX = -sinA;
    const normalY = cosA;
    const flipDist = this.spirit.flipAnim * 36;

    this.spirit.x = beamX + normalX * flipDist;
    this.spirit.y = beamY + normalY * flipDist;

    // Harvest fireflies while underneath
    if (this.spirit.isFlipped) {
      this.underBridgeFireflies.forEach(f => {
        if (!f.collected && Math.abs(this.spirit.x - f.x) < 26) {
          f.collected = true;
          this.sessionFireflies++;
          this.totalFireflies = StorageManager.addFireflies(1);
          SoundManager.playFireflyCollect();
          Haptics.light();
          this.spawnHarvestBurst(f.x, f.y);
          this.addFloatingText(f.x, f.y - 18, '+1', '#FFE875');
          this.updateHUD();
        }
      });
    }

    // THE TWIST CLIFF COLLISION: If flipped and hitting the cliff face of target island!
    if (this.spirit.isFlipped && this.spirit.x >= targetLeft - 6 && this.spirit.x <= targetLeft + 16) {
      this.spirit.hasBonked = true;
      this.combo = 0;
      this.pendingPoints = 0;
      this.hideComboBadge();
      SoundManager.playCliffBonk();
      Haptics.heavy();
      this.spawnCliffBonkShockwave(this.spirit.x, this.spirit.y);
      this.screenShakeTime = 0.15;
      this.screenShakeMagnitude = 5;
      this.state = STATES.FALLING_WATER;
      this.spirit.velY = 110;
      return;
    }

    // Check crossing outcome
    if (this.bridge.isSuccessfulLanding) {
      // Once the spirit reaches the end of the bridge onto the target pillar
      if (this.spirit.walkDistance >= this.bridge.length) {
        if (this.spirit.isFlipped) {
          // Fell because stayed under past the cliff
          this.combo = 0;
          this.pendingPoints = 0;
          this.hideComboBadge();
          this.state = STATES.FALLING_WATER;
          this.spirit.velY = 100;
          return;
        }

        this.spirit.x = this.bridge.contactTipX;
        this.spirit.y = targetPillar.y;
        this.spirit.onPillar = true;
      }
    } else {
      // Bridge failed: spirit reaches the tip (or screen right boundary), bridge swings down, spirit plummets visibly in frame!
      const maxVisibleX = this.cameraX + this.width - 18;
      if (this.spirit.walkDistance >= this.bridge.length || this.spirit.x >= maxVisibleX) {
        this.spirit.x = Math.min(this.spirit.x, maxVisibleX);
        this.bridge.angle += CONFIG.ROTATION_SPEED * 1.5 * dt;
        if (this.bridge.angle >= Math.PI / 2) {
          this.bridge.angle = Math.PI / 2;
        }
        this.state = STATES.FALLING_WATER;
        this.spirit.velY = 90;
      }
    }
  }

  completeCrossing() {
    this.score += this.pendingPoints;
    this.pendingPoints = 0;
    this.updateHUD();

    const newCurrent = this.pillars[1];
    this.targetCameraX = (newCurrent.x + newCurrent.width) - this.getScreenPivotX();
    this.pillars.shift();
    this.pillars[0].hasLotus = false;
    this.spawnNextPillar(this.pillars[0].x + this.pillars[0].width);
    this.bridge = null;
    this.spirit.onPillar = false;
    this.underBridgeFireflies = this.underBridgeFireflies.filter(f => !f.collected && f.x > this.pillars[0].x);
    this.state = STATES.READY_TO_STRETCH;
  }

  updateFallingWater(dt) {
    const waterLineY = this.height - this.getWaterOffset() + 20;
    const submerged = this.spirit.y >= waterLineY;

    if (submerged) {
      // Gentle water drag while still sinking continuously down to the bottom
      this.spirit.velY += CONFIG.GRAVITY * 0.65 * dt;
      this.spirit.velY *= Math.exp(-dt * 1.4);
    } else {
      this.spirit.velY += CONFIG.GRAVITY * dt;
    }

    this.spirit.y += this.spirit.velY * dt;
    this.spirit.fallRot = (this.spirit.fallRot || 0) + dt * 3.5;

    // Swing missed bridge down if still rotating
    if (this.bridge && !this.bridge.isSuccessfulLanding && this.bridge.angle < Math.PI / 2) {
      this.bridge.angle += CONFIG.ROTATION_SPEED * 1.8 * dt;
      if (this.bridge.angle > Math.PI / 2) this.bridge.angle = Math.PI / 2;
    }

    // Trigger splash once upon hitting the water surface, without stopping the fall
    if (submerged && !this.spirit.hasSplashed) {
      this.spirit.hasSplashed = true;
      SoundManager.playWaterSplash();
      Haptics.heavy();
      this.spawnWaterSplashParticles(this.spirit.x, waterLineY);
    }

    // Wait until the spirit has fallen all the way past the bottom of the screen
    if (this.spirit.y >= this.height + 55) {
      this.handleDeath();
    }
  }

  handleDeath() {
    CrazyGames.gameplayStop();
    this.totalDeaths = StorageManager.incrementDeaths();
    this.updateHUD();

    if (!this.hasUsedReviveInRun && this.score >= 2) {
      this.showReviveOffer();
    } else {
      this.showGameOver();
    }
  }

  /* ==========================================================================
     REWARDED SECOND CHANCE & GAME OVER
     ========================================================================== */
  showReviveOffer() {
    this.state = STATES.REVIVE_OFFER;
    this.modalRevive.classList.remove('hidden');
    this.reviveCountdownNum.textContent = '5';
    this.reviveRingProgress.style.strokeDashoffset = '0';

    const ringCircumference = 264;
    const startTime = performance.now();

    const updateRing = () => {
      if (this.state !== STATES.REVIVE_OFFER) return;
      const elapsed = (performance.now() - startTime) / 1000;
      const remaining = Math.max(0, 5 - elapsed);
      this.reviveCountdownNum.textContent = Math.ceil(remaining);

      const offset = ringCircumference * (1 - remaining / 5);
      this.reviveRingProgress.style.strokeDashoffset = offset.toString();

      if (remaining <= 0) {
        this.modalRevive.classList.add('hidden');
        this.showGameOver();
      } else {
        this.reviveTimer = requestAnimationFrame(updateRing);
      }
    };

    this.reviveTimer = requestAnimationFrame(updateRing);
  }

  cancelReviveCountdown() {
    if (this.reviveTimer) {
      cancelAnimationFrame(this.reviveTimer);
      this.reviveTimer = null;
    }
    this.modalRevive.classList.add('hidden');
  }

  applyRevive() {
    this.hasUsedReviveInRun = true;
    const currentPillar = this.pillars[0];

    this.spirit.x = currentPillar.x + currentPillar.width - 24;
    this.spirit.y = currentPillar.y;
    this.spirit.isFlipped = false;
    this.spirit.flipAnim = 0;
    this.spirit.velY = 0;
    this.spirit.hasBonked = false;
    this.spirit.hasSplashed = false;
    this.spirit.fallRot = 0;
    this.bridge = null;

    this.spawnReviveSparkles(this.spirit.x, this.spirit.y);
    CrazyGames.gameplayStart();
    this.hud.classList.remove('hidden');
    this.state = STATES.READY_TO_STRETCH;
  }

  showGameOver() {
    this.state = STATES.GAMEOVER;
    this.hud.classList.add('hidden');
    this.gameoverScreen.classList.remove('hidden');

    const isNewBest = this.score > this.highScore;
    if (isNewBest) {
      this.highScore = this.score;
      StorageManager.setHighScore(this.highScore);
      this.goNewRecord.classList.remove('hidden');
      CrazyGames.happytime();
    } else {
      this.goNewRecord.classList.add('hidden');
    }

    this.goScore.textContent = this.score;
    this.goBest.textContent = this.highScore;
    if (this.goDeaths) this.goDeaths.textContent = this.totalDeaths;
    this.goFireflies.textContent = this.sessionFireflies;

    // Only offer 2X rewarded ad if player actually harvested fireflies in this run
    if (this.sessionFireflies > 0 && !this.doubleFirefliesClaimed) {
      this.btnDoubleFireflies.classList.remove('hidden');
    } else {
      this.btnDoubleFireflies.classList.add('hidden');
    }

    if (CrazyGames.recordDeath()) {
      CrazyGames.showMidgameAd();
    }
  }

  /* ==========================================================================
     FX & PARTICLES
     ========================================================================== */
  addFloatingText(x, y, text, color) {
    this.floatingTexts.push({
      x: x,
      y: y,
      text: text,
      color: color,
      life: 0.9,
      scale: 0.8
    });
  }

  spawnLandingImpactDust(x, y) {
    for (let i = 0; i < 18; i++) {
      const angle = -Math.PI * 0.9 + Math.random() * Math.PI * 0.8;
      const speed = 40 + Math.random() * 90;
      this.particles.push({
        x: x,
        y: y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 2.5 + Math.random() * 3,
        color: Math.random() > 0.5 ? '#FFE082' : '#BCAAA4',
        life: 0.5 + Math.random() * 0.3
      });
    }
  }

  spawnLotusPetalExplosion(x, y) {
    for (let i = 0; i < 40; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 70 + Math.random() * 180;
      this.particles.push({
        x: x,
        y: y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 50,
        size: 3 + Math.random() * 4,
        color: Math.random() > 0.4 ? '#FFE875' : '#FFD54F',
        life: 0.9 + Math.random() * 0.5
      });
    }
  }

  spawnHarvestBurst(x, y) {
    for (let i = 0; i < 15; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 45 + Math.random() * 85;
      this.particles.push({
        x: x,
        y: y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 2.5 + Math.random() * 3,
        color: '#FFF59D',
        life: 0.55
      });
    }
  }

  spawnFlipSparks(x, y) {
    for (let i = 0; i < 8; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 10,
        y: y,
        vx: (Math.random() - 0.5) * 50,
        vy: -20 - Math.random() * 30,
        size: 2,
        color: this.currentSkin.lanternColor,
        life: 0.35
      });
    }
  }

  spawnCliffBonkShockwave(x, y) {
    for (let i = 0; i < 22; i++) {
      const angle = Math.PI * 0.75 + Math.random() * Math.PI * 0.5;
      const speed = 80 + Math.random() * 110;
      this.particles.push({
        x: x,
        y: y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 3.5,
        color: '#FF7043',
        life: 0.5
      });
    }
  }

  spawnWaterSplashParticles(x, y) {
    for (let i = 0; i < 28; i++) {
      const angle = -Math.PI * 0.8 + Math.random() * Math.PI * 0.6;
      const speed = 50 + Math.random() * 150;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 18,
        y: y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 2.5 + Math.random() * 3,
        color: '#81D4FA',
        life: 0.75
      });
    }
  }

  spawnReviveSparkles(x, y) {
    for (let i = 0; i < 40; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 40 + Math.random() * 130;
      this.particles.push({
        x: x,
        y: y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 3,
        color: '#E0E0E0',
        life: 1.1
      });
    }
  }

  spawnFireworks(x, y) {
    for (let i = 0; i < 55; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 80 + Math.random() * 190;
      this.particles.push({
        x: x,
        y: y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 3.5,
        color: Math.random() > 0.5 ? '#FFD54F' : '#FF8A65',
        life: 1.2
      });
    }
  }

  updateAtmosphere(dt) {
    const frameScale = dt * 60;
    this.bgPetals.forEach(p => {
      p.x += p.speedX * frameScale;
      p.y += p.speedY * frameScale;
      p.rot += p.rotSpeed * frameScale;
      if (p.x < -20) p.x = this.width + 20;
      if (p.y > this.height) p.y = -20;
    });

    this.bgFireflies.forEach(f => {
      f.floatOffset += dt * f.speed;
    });
  }

  /* ==========================================================================
     HUD & SHOP
     ========================================================================== */
  updateHUD() {
    this.hudScore.textContent = this.score;
    this.hudFireflies.textContent = this.totalFireflies;
    if (this.hudDeaths) this.hudDeaths.textContent = this.totalDeaths;
  }

  showComboBadge(combo) {
    this.comboBadge.classList.remove('hidden');
    this.comboCount.textContent = combo;
  }

  hideComboBadge() {
    this.comboBadge.classList.add('hidden');
  }

  renderShop() {
    this.skinsGrid.innerHTML = '';
    const unlocked = StorageManager.getUnlockedSkins();
    const currentId = StorageManager.getSelectedSkin();

    SKINS_CATALOG.forEach(skin => {
      const isUnlocked = unlocked.includes(skin.id);
      const isSelected = skin.id === currentId;

      const card = document.createElement('div');
      card.className = `skin-card ${isSelected ? 'selected' : ''}`;
      if (skin.cardGlow) {
        card.style.setProperty('--card-glow', skin.cardGlow);
      }

      // Elegant SVG Emblem Box
      const emblemBox = document.createElement('div');
      emblemBox.className = 'skin-emblem-box';
      if (skin.cardGlow) {
        emblemBox.style.setProperty('--emblem-glow', skin.cardGlow);
      }
      emblemBox.innerHTML = skin.svgEmblem;

      const title = document.createElement('div');
      title.className = 'skin-name';
      title.textContent = skin.name;

      const desc = document.createElement('div');
      desc.className = 'skin-desc';
      desc.textContent = skin.desc;

      const actionBtn = document.createElement('button');
      actionBtn.className = `skin-btn ${isSelected ? 'equipped' : (isUnlocked ? 'equip' : 'locked')}`;

      if (isSelected) {
        actionBtn.textContent = 'EQUIPPED';
      } else if (isUnlocked) {
        actionBtn.textContent = 'EQUIP';
        const equipSkin = (e) => {
          e.stopPropagation();
          StorageManager.setSelectedSkin(skin.id);
          this.selectedSkinId = skin.id;
          this.currentSkin = skin;
          this.renderShop();
        };
        actionBtn.addEventListener('click', equipSkin);
        card.addEventListener('click', equipSkin);
      } else {
        actionBtn.innerHTML = `<span>${skin.cost}</span> <svg class="svg-icon firefly-icon-small" viewBox="0 0 24 24"><circle cx="12" cy="12" r="5" fill="#FFE875"/></svg>`;
        const buySkin = (e) => {
          e.stopPropagation();
          if (this.totalFireflies >= skin.cost) {
            this.totalFireflies = StorageManager.addFireflies(-skin.cost);
            StorageManager.unlockSkin(skin.id);
            StorageManager.setSelectedSkin(skin.id);
            this.selectedSkinId = skin.id;
            this.currentSkin = skin;
            this.shopFireflies.textContent = this.totalFireflies;
            this.updateHUD();
            this.renderShop();
            SoundManager.playFireflyCollect();
            this.spawnFireworks(this.width / 2, this.height / 3);
          } else {
            actionBtn.style.transform = 'translateX(4px)';
            setTimeout(() => actionBtn.style.transform = 'none', 140);
          }
        };
        actionBtn.addEventListener('click', buySkin);
        card.addEventListener('click', buySkin);
      }

      card.appendChild(emblemBox);
      card.appendChild(title);
      card.appendChild(desc);
      card.appendChild(actionBtn);
      this.skinsGrid.appendChild(card);
    });
  }

  /* ==========================================================================
     RENDERER - UKIYO-E TWILIGHT & STUDIO JUICE
     ========================================================================== */
  render() {
    this.ctx.save();

    // Screen Shake Offset
    if (this.screenShakeTime > 0) {
      this.ctx.clearRect(0, 0, this.width, this.height);
      const sx = (Math.random() - 0.5) * this.screenShakeMagnitude * 2;
      const sy = (Math.random() - 0.5) * this.screenShakeMagnitude * 2;
      this.ctx.translate(sx, sy);
    }

    // 1. Pre-rendered Static Sky, Moon, Mountains, Distant Torii, Water Base & Vignette
    this.ctx.drawImage(this.bgCacheCanvas, 0, 0, this.width, this.height);

    // 2. Animated Water Ripples & Ambient Water Fireflies
    this.drawWaterAnim();

    // 3. Background Sakura Petals
    this.drawSakuraPetals();

    // Camera Transform for World Entities
    this.ctx.save();
    this.ctx.translate(-this.cameraX, 0);

    // 4. Pillars & Stone Lanterns (Tōrō)
    this.drawPillars();

    // 5. Under-bridge Harvestable Fireflies
    this.drawUnderBridgeFireflies();

    // 6. Bamboo Bridge
    this.drawBridge();

    // 7. Traveler Ninja
    this.drawSpirit();

    // 8. Floating Text & Particles
    this.drawParticles();
    this.drawFloatingTexts();

    // 9. Tutorial Prompts on First Bridges
    this.drawInGamePrompts();

    this.ctx.restore(); // Restore Camera
    this.ctx.restore();
  }

  drawSky(ctx = this.ctx) {
    const skyGrad = ctx.createLinearGradient(0, 0, 0, this.height);
    skyGrad.addColorStop(0.0, '#0D111D');
    skyGrad.addColorStop(0.35, '#1B1933');
    skyGrad.addColorStop(0.60, '#3B2A47');
    skyGrad.addColorStop(0.78, '#D98A6C');
    skyGrad.addColorStop(1.0, '#F7B27D');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, this.width, this.height);
  }

  drawMoon(ctx = this.ctx) {
    const moonX = this.width * 0.78;
    const moonY = this.height * 0.22;
    const moonRadius = 48;

    const halo = ctx.createRadialGradient(moonX, moonY, moonRadius * 0.8, moonX, moonY, moonRadius * 2.8);
    halo.addColorStop(0, 'rgba(255, 245, 215, 0.35)');
    halo.addColorStop(1, 'rgba(255, 245, 215, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(moonX, moonY, moonRadius * 2.8, 0, Math.PI * 2);
    ctx.fill();

    const moonDisc = ctx.createRadialGradient(moonX - 10, moonY - 10, 4, moonX, moonY, moonRadius);
    moonDisc.addColorStop(0, '#FFFDF0');
    moonDisc.addColorStop(0.85, '#F7EDD0');
    moonDisc.addColorStop(1, '#E6D3A7');
    ctx.fillStyle = moonDisc;
    ctx.beginPath();
    ctx.arc(moonX, moonY, moonRadius, 0, Math.PI * 2);
    ctx.fill();

    // Japanese woodblock cloud silhouettes
    ctx.fillStyle = 'rgba(27, 25, 51, 0.45)';
    ctx.beginPath();
    ctx.roundRect(moonX - 55, moonY - 8, 85, 12, 6);
    ctx.roundRect(moonX - 25, moonY + 12, 95, 10, 5);
    ctx.fill();
  }

  drawMountains(ctx = this.ctx) {
    const waterY = this.height - this.getWaterOffset();

    // Layer 1: Distant Purple Mountains
    ctx.fillStyle = '#261F36';
    ctx.beginPath();
    ctx.moveTo(0, waterY);
    ctx.lineTo(0, waterY - 140);
    ctx.quadraticCurveTo(this.width * 0.25, waterY - 240, this.width * 0.5, waterY - 150);
    ctx.quadraticCurveTo(this.width * 0.75, waterY - 260, this.width, waterY - 130);
    ctx.lineTo(this.width, waterY);
    ctx.closePath();
    ctx.fill();

    // Distant Torii Gate silhouetted in the twilight mist between mountain ridges
    const toriiX = this.width * 0.28;
    const toriiY = waterY - 148;
    this.drawDistantTorii(toriiX, toriiY, 0.72, ctx);

    // Layer 2: Midground Ridge
    ctx.fillStyle = '#1A1829';
    ctx.beginPath();
    ctx.moveTo(0, waterY);
    ctx.lineTo(0, waterY - 90);
    ctx.quadraticCurveTo(this.width * 0.35, waterY - 170, this.width * 0.65, waterY - 95);
    ctx.quadraticCurveTo(this.width * 0.85, waterY - 150, this.width, waterY - 80);
    ctx.lineTo(this.width, waterY);
    ctx.closePath();
    ctx.fill();

    // Layer 3: Foreground Pine Hill
    ctx.fillStyle = '#10111A';
    ctx.beginPath();
    ctx.moveTo(0, waterY);
    ctx.lineTo(0, waterY - 45);
    ctx.quadraticCurveTo(this.width * 0.2, waterY - 75, this.width * 0.45, waterY - 35);
    ctx.quadraticCurveTo(this.width * 0.7, waterY - 65, this.width, waterY - 30);
    ctx.lineTo(this.width, waterY);
    ctx.closePath();
    ctx.fill();
  }

  drawDistantTorii(x, y, scale = 1, ctx = this.ctx) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.fillStyle = 'rgba(196, 56, 56, 0.42)';

    ctx.fillRect(-22, 0, 5, 55);
    ctx.fillRect(17, 0, 5, 55);

    ctx.beginPath();
    ctx.roundRect(-30, -5, 60, 6, 2);
    ctx.roundRect(-26, 6, 52, 4, 1);
    ctx.fill();

    ctx.restore();
  }

  drawStaticWater(ctx = this.ctx) {
    const waterOffset = this.getWaterOffset();
    const waterY = this.height - waterOffset;
    const waterHeight = waterOffset;

    const waterGrad = ctx.createLinearGradient(0, waterY, 0, this.height);
    waterGrad.addColorStop(0.0, '#121626');
    waterGrad.addColorStop(0.3, '#0E111E');
    waterGrad.addColorStop(1.0, '#06080D');
    ctx.fillStyle = waterGrad;
    ctx.fillRect(0, waterY, this.width, waterHeight);

    const moonX = this.width * 0.78;
    const reflGrad = ctx.createLinearGradient(moonX - 50, waterY, moonX + 50, waterY);
    reflGrad.addColorStop(0, 'rgba(245, 194, 107, 0)');
    reflGrad.addColorStop(0.5, 'rgba(245, 194, 107, 0.18)');
    reflGrad.addColorStop(1, 'rgba(245, 194, 107, 0)');
    ctx.fillStyle = reflGrad;
    ctx.fillRect(moonX - 60, waterY, 120, waterHeight);
  }

  drawWaterAnim() {
    const waterY = this.height - this.getWaterOffset();

    // Animated Waves
    this.ctx.strokeStyle = 'rgba(247, 178, 125, 0.15)';
    this.ctx.lineWidth = 1;
    const time = performance.now() * 0.0015;
    this.ctx.beginPath();
    for (let r = 0; r < 5; r++) {
      const yPos = waterY + 15 + r * 18;
      const waveShift = Math.sin(time + r * 1.2) * 12;
      this.ctx.moveTo(20 + waveShift, yPos);
      this.ctx.lineTo(this.width - 20 + waveShift, yPos);
    }
    this.ctx.stroke();

    // Water Fireflies (single batched path)
    this.ctx.fillStyle = 'rgba(255, 232, 117, 0.7)';
    this.ctx.beginPath();
    for (let i = 0; i < this.bgFireflies.length; i++) {
      const f = this.bgFireflies[i];
      const fy = f.y + Math.sin(f.floatOffset) * 6;
      this.ctx.moveTo(f.x + f.size, fy);
      this.ctx.arc(f.x, fy, f.size, 0, Math.PI * 2);
    }
    this.ctx.fill();
  }

  drawSakuraPetals() {
    this.ctx.fillStyle = 'rgba(255, 204, 213, 0.65)';
    this.bgPetals.forEach(p => {
      this.ctx.save();
      this.ctx.translate(p.x, p.y);
      this.ctx.rotate(p.rot);
      this.ctx.beginPath();
      this.ctx.ellipse(0, 0, p.size * 1.5, p.size * 0.75, 0, 0, Math.PI * 2);
      this.ctx.fill();
      this.ctx.restore();
    });
  }

  drawPillars() {
    this.pillars.forEach((p) => {
      // Carved Stone Pillar Body
      const grad = this.ctx.createLinearGradient(p.x, p.y, p.x + p.width, p.y);
      grad.addColorStop(0, '#2D273B');
      grad.addColorStop(0.3, '#3B334C');
      grad.addColorStop(0.8, '#262133');
      grad.addColorStop(1, '#1A1624');
      this.ctx.fillStyle = grad;
      this.ctx.fillRect(p.x, p.y, p.width, p.height);

      // Fine Ukiyo-e ink outline
      this.ctx.strokeStyle = '#0E0C14';
      this.ctx.lineWidth = 2.5;
      this.ctx.strokeRect(p.x, p.y, p.width, p.height);

      // Top Wooden / Moss Cap
      this.ctx.fillStyle = '#4A4031';
      this.ctx.fillRect(p.x, p.y - 4, p.width, 6);
      this.ctx.fillStyle = '#6E604A';
      this.ctx.fillRect(p.x, p.y - 4, p.width, 2);

      // Little stylized grass tufts on island edge
      this.drawGrassTuft(p.x + 8, p.y - 4);
      this.drawGrassTuft(p.x + p.width - 12, p.y - 4);

      // Stone Lantern (Tōrō) on selected islands
      if (p.hasLantern) {
        this.drawStoneLantern(p.x + p.width - 16, p.y - 4);
      }

      // Golden Lotus (PERFECT Zone)
      if (p.hasLotus) {
        this.drawLotusFlower(p);
      }
    });
  }

  drawGrassTuft(x, y) {
    this.ctx.fillStyle = '#558B2F';
    this.ctx.beginPath();
    this.ctx.moveTo(x, y);
    this.ctx.lineTo(x - 3, y - 6);
    this.ctx.lineTo(x, y - 2);
    this.ctx.lineTo(x + 3, y - 8);
    this.ctx.lineTo(x + 1, y);
    this.ctx.fill();
  }

  drawStoneLantern(x, y) {
    this.ctx.save();
    this.ctx.translate(x, y);

    // Stone base
    this.ctx.fillStyle = '#424242';
    this.ctx.fillRect(-5, -6, 10, 6);

    // Light chamber
    this.ctx.fillStyle = '#FFE082';
    this.ctx.fillRect(-3, -12, 6, 6);

    // Roof
    this.ctx.fillStyle = '#212121';
    this.ctx.beginPath();
    this.ctx.moveTo(0, -16);
    this.ctx.lineTo(-7, -12);
    this.ctx.lineTo(7, -12);
    this.ctx.closePath();
    this.ctx.fill();

    this.ctx.restore();
  }

  drawLotusFlower(pillar) {
    const centerX = pillar.x + pillar.width / 2;
    const centerY = pillar.y - 2;

    this.ctx.save();
    this.ctx.translate(centerX, centerY);

    // Outer Glowing Aura (Cached offscreen sprite for 60 FPS mobile)
    const lotusAura = this.getGlowSprite('rgba(255, 232, 117, 0.7)', 20);
    this.ctx.drawImage(lotusAura, -20, -20);

    // Blooming scale on Perfect hit
    const scale = pillar.isLotusBlooming ? pillar.bloomScale : 1;
    this.ctx.scale(scale, scale);

    this.ctx.fillStyle = '#FFE875';
    this.ctx.strokeStyle = '#E69500';
    this.ctx.lineWidth = 1.2;

    // 5 Petals
    for (let angle of [-0.45, -0.2, 0, 0.2, 0.45]) {
      this.ctx.save();
      this.ctx.rotate(angle);
      this.ctx.beginPath();
      this.ctx.ellipse(0, -7, 3.2, 8, 0, 0, Math.PI * 2);
      this.ctx.fill();
      this.ctx.stroke();
      this.ctx.restore();
    }

    // Jewel core
    this.ctx.fillStyle = '#FF6F00';
    this.ctx.beginPath();
    this.ctx.arc(0, -2, 3, 0, Math.PI * 2);
    this.ctx.fill();

    this.ctx.restore();
  }

  drawUnderBridgeFireflies() {
    const glowSprite = this.getGlowSprite('rgba(255, 232, 117, 0.85)', 14);
    for (let i = 0; i < this.underBridgeFireflies.length; i++) {
      const f = this.underBridgeFireflies[i];
      if (f.collected) continue;
      f.pulse += 0.05;
      const r = 11 + Math.sin(f.pulse) * 3;
      this.ctx.drawImage(glowSprite, f.x - r, f.y - r, r * 2, r * 2);

      this.ctx.fillStyle = '#FFF9C4';
      this.ctx.beginPath();
      this.ctx.arc(f.x, f.y, 3.5, 0, Math.PI * 2);
      this.ctx.fill();
    }
  }

  drawBridge() {
    if (!this.bridge) return;

    this.ctx.save();
    this.ctx.translate(this.bridge.pivotX, this.bridge.pivotY);
    this.ctx.rotate(this.bridge.angle);

    const length = this.bridge.length;
    const thickness = 6;

    // Subtle MAX length guide while stretching so player knows bamboo length is bounded
    if (this.state === STATES.STRETCHING) {
      const maxLen = this.getMaxBridgeLength();
      this.ctx.save();
      this.ctx.strokeStyle = this.bridge.isAtMaxLength ? 'rgba(255, 138, 101, 0.85)' : 'rgba(245, 194, 107, 0.32)';
      this.ctx.lineWidth = 1.4;
      this.ctx.setLineDash([4, 4]);
      this.ctx.beginPath();
      this.ctx.moveTo(0, 0);
      this.ctx.lineTo(maxLen, 0);
      this.ctx.stroke();
      this.ctx.setLineDash([]);

      // Small cap tick at maxLen
      this.ctx.beginPath();
      this.ctx.moveTo(maxLen, -8);
      this.ctx.lineTo(maxLen, 8);
      this.ctx.stroke();
      this.ctx.restore();
    }

    // Golden Bamboo Gradient
    const bambooGrad = this.ctx.createLinearGradient(0, -thickness / 2, 0, thickness / 2);
    bambooGrad.addColorStop(0, '#FFE082');
    bambooGrad.addColorStop(0.5, this.bridge.isAtMaxLength ? '#FF8A65' : '#FFB300');
    bambooGrad.addColorStop(1, '#C67100');
    this.ctx.fillStyle = bambooGrad;
    this.ctx.fillRect(0, -thickness / 2, length, thickness);

    // Fine Ink Outline
    this.ctx.strokeStyle = '#422800';
    this.ctx.lineWidth = 1.2;
    this.ctx.strokeRect(0, -thickness / 2, length, thickness);

    // Bamboo Nodes (Detailed segments every 26px)
    this.ctx.fillStyle = '#FFE57F';
    this.ctx.strokeStyle = '#3E2723';
    this.ctx.lineWidth = 0.9;
    for (let x = 26; x < length; x += 26) {
      this.ctx.beginPath();
      this.ctx.ellipse(x, 0, 2, thickness / 2 + 1.4, 0, 0, Math.PI * 2);
      this.ctx.fill();
      this.ctx.stroke();
    }

    // Stylized Bamboo Sprout Leaf at Tip
    this.ctx.fillStyle = '#81C784';
    this.ctx.beginPath();
    this.ctx.ellipse(length + 2, -4, 6, 2.5, -Math.PI / 5, 0, Math.PI * 2);
    this.ctx.fill();

    this.ctx.restore();
  }

  drawSpirit() {
    if (!this.spirit) return;

    this.ctx.save();
    this.ctx.translate(this.spirit.x, this.spirit.y);

    // Rotate along the inclined bridge angle only while walking on the bridge
    if (this.bridge && this.state === STATES.WALKING && !this.spirit.onPillar) {
      this.ctx.rotate(this.bridge.angle);
    } else if (this.state === STATES.FALLING_WATER && this.spirit.fallRot) {
      this.ctx.rotate(this.spirit.fallRot);
    }

    // Upside-down flip for reverse traversal
    if (this.spirit.flipAnim > 0.01) {
      this.ctx.scale(1, 1 - 2 * this.spirit.flipAnim);
    }

    const skin = this.currentSkin;
    const isWalking = this.state === STATES.WALKING && !this.spirit.hasBonked;
    const timeWave = performance.now() * 0.005;
    const stepPhase = isWalking ? this.spirit.walkCycle : 0;

    // 1. Lantern Dynamic Halo (Cached offscreen sprite)
    const lanternSwing = isWalking ? Math.sin(stepPhase) * 0.22 : Math.sin(timeWave * 0.6) * 0.06;
    const lanternX = 18;
    const lanternY = -14;

    const haloSprite = this.getGlowSprite(skin.haloColor, 75);
    this.ctx.drawImage(haloSprite, lanternX - 75, lanternY - 75);

    // 2. Katana hilt peeking behind back
    this.ctx.save();
    this.ctx.strokeStyle = '#37474F';
    this.ctx.lineWidth = 2.4;
    this.ctx.lineCap = 'round';
    this.ctx.beginPath();
    this.ctx.moveTo(-3, -15);
    this.ctx.lineTo(-11, -31);
    this.ctx.stroke();
    // Katana gold tsuba (guard)
    this.ctx.strokeStyle = '#FFD54F';
    this.ctx.lineWidth = 1.6;
    this.ctx.beginPath();
    this.ctx.moveTo(-11, -27);
    this.ctx.lineTo(-7, -29);
    this.ctx.stroke();
    this.ctx.restore();

    // 3. Animated Flowing Ninja Scarf (Streams behind in the wind)
    const scarfWave1 = Math.sin(timeWave + stepPhase * 0.6) * 3.5;
    const scarfWave2 = Math.cos(timeWave * 1.2 + stepPhase * 0.5) * 3;
    this.ctx.strokeStyle = skin.capeColor;
    this.ctx.lineCap = 'round';
    this.ctx.lineWidth = 4.5;
    this.ctx.beginPath();
    this.ctx.moveTo(-4, -18);
    this.ctx.quadraticCurveTo(-13, -19 + scarfWave1 * 0.5, -21, -15 + scarfWave1);
    this.ctx.stroke();

    this.ctx.lineWidth = 3;
    this.ctx.beginPath();
    this.ctx.moveTo(-4, -17);
    this.ctx.quadraticCurveTo(-11, -13 + scarfWave2 * 0.5, -17, -10 + scarfWave2);
    this.ctx.stroke();

    // 4. Little Ninja Legs (Animated stepping stride while walking)
    const leftLegX = isWalking ? Math.sin(stepPhase) * 4.5 : -3;
    const rightLegX = isWalking ? -Math.sin(stepPhase) * 4.5 : 3;
    const leftLift = isWalking ? Math.max(0, -Math.cos(stepPhase)) * 2.5 : 0;
    const rightLift = isWalking ? Math.max(0, Math.cos(stepPhase)) * 2.5 : 0;

    // Back leg
    this.ctx.fillStyle = '#111420';
    this.ctx.beginPath();
    this.ctx.roundRect(leftLegX - 2.2, -7 - leftLift, 4.4, 7, 2);
    this.ctx.fill();
    // Front leg
    this.ctx.fillStyle = '#1A1E30';
    this.ctx.beginPath();
    this.ctx.roundRect(rightLegX - 2.2, -7 - rightLift, 4.4, 7, 2);
    this.ctx.fill();

    // 5. Ninja Body / Shinobi Tunic
    this.ctx.fillStyle = '#1B2033';
    this.ctx.strokeStyle = '#090B12';
    this.ctx.lineWidth = 1.2;
    this.ctx.beginPath();
    this.ctx.roundRect(-6.5, -19, 13, 13, 4);
    this.ctx.fill();
    this.ctx.stroke();

    // Colored Shinobi Waist Sash
    this.ctx.fillStyle = skin.capeColor;
    this.ctx.fillRect(-6.5, -11.5, 13, 2.8);

    // 6. Ninja Hooded Head
    this.ctx.fillStyle = '#1B2033';
    this.ctx.strokeStyle = '#090B12';
    this.ctx.lineWidth = 1.2;
    this.ctx.beginPath();
    this.ctx.arc(0.5, -25.5, 9, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.stroke();

    // Exposed Eye Slit (Warm skin band across ninja eyes)
    this.ctx.fillStyle = '#F5D0B5';
    this.ctx.beginPath();
    this.ctx.roundRect(-1.5, -28, 10.2, 4.8, 2);
    this.ctx.fill();

    // Focused Ninja Eyes (Twinkling & Blinking)
    if (!this.spirit.isBlinking) {
      this.ctx.fillStyle = '#111420';
      this.ctx.beginPath();
      this.ctx.arc(2.3, -25.6, 1.35, 0, Math.PI * 2);
      this.ctx.arc(6.6, -25.6, 1.35, 0, Math.PI * 2);
      this.ctx.fill();
      // Subtle eye shine
      this.ctx.fillStyle = '#FFFFFF';
      this.ctx.beginPath();
      this.ctx.arc(2.7, -26, 0.5, 0, Math.PI * 2);
      this.ctx.arc(7.0, -26, 0.5, 0, Math.PI * 2);
      this.ctx.fill();
    } else {
      this.ctx.strokeStyle = '#111420';
      this.ctx.lineWidth = 1.1;
      this.ctx.beginPath();
      this.ctx.moveTo(1.1, -25.6);
      this.ctx.lineTo(3.5, -25.6);
      this.ctx.moveTo(5.4, -25.6);
      this.ctx.lineTo(7.8, -25.6);
      this.ctx.stroke();
    }

    // Ninja Headband (Hachimaki) + Small Metal Forehead Plate
    this.ctx.fillStyle = skin.capeColor;
    this.ctx.beginPath();
    this.ctx.roundRect(-8.5, -31.5, 18, 3.2, 1.5);
    this.ctx.fill();
    // Metal forehead emblem
    this.ctx.fillStyle = '#CFD8DC';
    this.ctx.strokeStyle = '#455A64';
    this.ctx.lineWidth = 0.7;
    this.ctx.beginPath();
    this.ctx.roundRect(1.5, -31.2, 6, 2.5, 0.8);
    this.ctx.fill();
    this.ctx.stroke();

    // 7. Forward Arm & Bamboo Stick holding the Lantern
    this.ctx.strokeStyle = '#1B2033';
    this.ctx.lineWidth = 3;
    this.ctx.lineCap = 'round';
    this.ctx.beginPath();
    this.ctx.moveTo(4, -15);
    this.ctx.lineTo(10, -17);
    this.ctx.stroke();

    // Small bamboo pole extending to lantern cord
    this.ctx.strokeStyle = '#C89D66';
    this.ctx.lineWidth = 1.6;
    this.ctx.beginPath();
    this.ctx.moveTo(8, -15);
    this.ctx.lineTo(lanternX, lanternY - 5);
    this.ctx.stroke();

    // 8. Hanging Lantern / Emblem Customized by Equipped Skin
    this.ctx.save();
    this.ctx.translate(lanternX, lanternY);
    this.ctx.rotate(lanternSwing);

    // Cord
    this.ctx.strokeStyle = '#3E2723';
    this.ctx.lineWidth = 1.2;
    this.ctx.beginPath();
    this.ctx.moveTo(0, -5);
    this.ctx.lineTo(0, 0);
    this.ctx.stroke();

    switch (skin.id) {
      case 'crimson_torii':
        // Miniature sacred Torii shrine gate
        this.ctx.fillStyle = '#D32F2F';
        // Twin pillars
        this.ctx.fillRect(-6, 2, 2.5, 12);
        this.ctx.fillRect(3.5, 2, 2.5, 12);
        // Crossbeam curved
        this.ctx.fillStyle = '#212121';
        this.ctx.beginPath();
        this.ctx.roundRect(-9, 0, 18, 2.5, 1);
        this.ctx.fill();
        this.ctx.fillStyle = '#D32F2F';
        this.ctx.fillRect(-7, 3.5, 14, 2);
        // Center sacred fire
        this.ctx.fillStyle = '#FFE082';
        this.ctx.beginPath();
        this.ctx.arc(0, 8, 2.5, 0, Math.PI * 2);
        this.ctx.fill();
        break;

      case 'jade_bamboo':
        // Beveled jade bamboo stalk lantern
        this.ctx.fillStyle = '#43A047';
        this.ctx.strokeStyle = '#1B5E20';
        this.ctx.lineWidth = 0.8;
        this.ctx.beginPath();
        this.ctx.moveTo(-4, 2);
        this.ctx.lineTo(4, -1);
        this.ctx.lineTo(4, 13);
        this.ctx.lineTo(-4, 13);
        this.ctx.closePath();
        this.ctx.fill();
        this.ctx.stroke();
        // Stalk node ring
        this.ctx.strokeStyle = '#C8E6C9';
        this.ctx.beginPath();
        this.ctx.moveTo(-4, 7);
        this.ctx.lineTo(4, 6);
        this.ctx.stroke();
        // Emerald green flame core
        this.ctx.fillStyle = '#E8F5E9';
        this.ctx.beginPath();
        this.ctx.arc(0, 6.5, 2.2, 0, Math.PI * 2);
        this.ctx.fill();
        // Mini bamboo leaf sprout
        this.ctx.fillStyle = '#81C784';
        this.ctx.beginPath();
        this.ctx.ellipse(5, 5, 3.5, 1.2, -0.4, 0, Math.PI * 2);
        this.ctx.fill();
        break;

      case 'kitsune_mask':
        // Mystical fox spirit mask badge + blue wisp
        this.ctx.fillStyle = '#FAFAFA';
        this.ctx.strokeStyle = '#BDBDBD';
        this.ctx.lineWidth = 0.8;
        // Fox head contour
        this.ctx.beginPath();
        this.ctx.moveTo(-6, 2);
        this.ctx.lineTo(-7, -2);
        this.ctx.lineTo(-3, 0);
        this.ctx.lineTo(3, 0);
        this.ctx.lineTo(7, -2);
        this.ctx.lineTo(6, 2);
        this.ctx.lineTo(0, 9);
        this.ctx.closePath();
        this.ctx.fill();
        this.ctx.stroke();
        // Red markings
        this.ctx.fillStyle = '#D32F2F';
        this.ctx.fillRect(-5, 2, 2, 2);
        this.ctx.fillRect(3, 2, 2, 2);
        // Golden piercing eyes
        this.ctx.fillStyle = '#FFD700';
        this.ctx.beginPath();
        this.ctx.arc(-2.5, 3.5, 1, 0, Math.PI * 2);
        this.ctx.arc(2.5, 3.5, 1, 0, Math.PI * 2);
        this.ctx.fill();
        // Suspended blue will-o-wisp
        this.ctx.fillStyle = '#80D8FF';
        this.ctx.beginPath();
        this.ctx.arc(0, 12, 2.2, 0, Math.PI * 2);
        this.ctx.fill();
        break;

      case 'moon_spirit':
        // Silver crescent moon with celestial star
        this.ctx.fillStyle = '#ECEFF1';
        this.ctx.strokeStyle = '#90A4AE';
        this.ctx.lineWidth = 0.8;
        this.ctx.beginPath();
        this.ctx.arc(0, 6, 6, -Math.PI * 0.45, Math.PI * 0.6);
        this.ctx.arc(-2, 5, 5.2, Math.PI * 0.6, -Math.PI * 0.45, true);
        this.ctx.closePath();
        this.ctx.fill();
        this.ctx.stroke();
        // Silver sparkle
        this.ctx.fillStyle = '#E0F7FA';
        this.ctx.beginPath();
        this.ctx.arc(3.5, 2, 1.3, 0, Math.PI * 2);
        this.ctx.arc(-3.5, 10, 1, 0, Math.PI * 2);
        this.ctx.fill();
        break;

      case 'golden_dragon':
        // Imperial golden dragon medallion
        this.ctx.fillStyle = '#FFD54F';
        this.ctx.strokeStyle = '#E65100';
        this.ctx.lineWidth = 1;
        this.ctx.beginPath();
        this.ctx.arc(0, 6, 7, 0, Math.PI * 2);
        this.ctx.fill();
        this.ctx.stroke();
        // Dragon coil inner ring
        this.ctx.strokeStyle = '#BF360C';
        this.ctx.lineWidth = 0.8;
        this.ctx.beginPath();
        this.ctx.arc(0, 6, 4.5, 0, Math.PI * 1.6);
        this.ctx.stroke();
        // Flaming solar pearl
        this.ctx.fillStyle = '#FFF9C4';
        this.ctx.beginPath();
        this.ctx.arc(0, 6, 2.4, 0, Math.PI * 2);
        this.ctx.fill();
        break;

      case 'classic_paper':
      default:
        // Oval washi paper chōchin with dark caps, ribbed rings, and crimson tassel
        this.ctx.fillStyle = '#212121';
        this.ctx.fillRect(-4, 0, 8, 1.8);
        // Oval body
        this.ctx.fillStyle = '#FFA000';
        this.ctx.strokeStyle = '#795548';
        this.ctx.lineWidth = 0.8;
        this.ctx.beginPath();
        this.ctx.ellipse(0, 6, 5, 6, 0, 0, Math.PI * 2);
        this.ctx.fill();
        this.ctx.stroke();
        // Horizontal ribbing lines
        this.ctx.strokeStyle = '#8D4F00';
        this.ctx.lineWidth = 0.6;
        this.ctx.beginPath();
        this.ctx.moveTo(-4, 4);
        this.ctx.lineTo(4, 4);
        this.ctx.moveTo(-4.8, 6);
        this.ctx.lineTo(4.8, 6);
        this.ctx.moveTo(-4, 8);
        this.ctx.lineTo(4, 8);
        this.ctx.stroke();
        // Bottom cap & red tassel
        this.ctx.fillStyle = '#212121';
        this.ctx.fillRect(-3, 11, 6, 1.5);
        this.ctx.strokeStyle = '#D32F2F';
        this.ctx.lineWidth = 1.2;
        this.ctx.beginPath();
        this.ctx.moveTo(0, 12.5);
        this.ctx.lineTo(0, 16);
        this.ctx.stroke();
        // Warm core light
        this.ctx.fillStyle = '#FFFDE7';
        this.ctx.beginPath();
        this.ctx.arc(0, 6, 2, 0, Math.PI * 2);
        this.ctx.fill();
        break;
    }

    this.ctx.restore();
    this.ctx.restore();
  }

  drawParticles() {
    this.particles.forEach(pt => {
      this.ctx.fillStyle = pt.color;
      this.ctx.beginPath();
      this.ctx.arc(pt.x, pt.y, Math.max(0.5, pt.size), 0, Math.PI * 2);
      this.ctx.fill();
    });
  }

  drawFloatingTexts() {
    this.ctx.save();
    this.ctx.font = '700 18px "Fredoka", sans-serif';
    this.ctx.textAlign = 'center';

    this.floatingTexts.forEach(ft => {
      this.ctx.save();
      this.ctx.translate(ft.x, ft.y);
      this.ctx.scale(ft.scale, ft.scale);
      this.ctx.globalAlpha = Math.min(1, ft.life * 1.5);

      // Dark drop shadow
      this.ctx.fillStyle = '#1A1024';
      this.ctx.fillText(ft.text, 1, 1);

      // Core text
      this.ctx.fillStyle = ft.color;
      this.ctx.fillText(ft.text, 0, 0);
      this.ctx.restore();
    });

    this.ctx.restore();
  }

  drawInGamePrompts() {
    if (!this.tutOverlay.classList.contains('hidden')) return;

    const now = performance.now();
    const p0 = this.pillars[0];
    const p1 = this.pillars[1];

    // 1. First-bridge clear interactive hold & target prompts
    if (this.score === 0 && p0 && p1 && this.state === STATES.READY_TO_STRETCH) {
      this.ctx.save();
      this.ctx.font = '600 13px "Fredoka", sans-serif';
      this.ctx.textAlign = 'center';

      const pivotX = p0.x + p0.width;
      const pivotY = p0.y;
      const pulse = (now * 0.004) % 1;
      const bob = Math.sin(now * 0.006) * 3;

      // Pulsing touch ripple near spirit
      this.ctx.strokeStyle = `rgba(255, 232, 117, ${(1 - pulse) * 0.7})`;
      this.ctx.lineWidth = 2;
      this.ctx.beginPath();
      this.ctx.arc(pivotX - 18, pivotY - 58, 10 + pulse * 14, 0, Math.PI * 2);
      this.ctx.stroke();

      // Hold prompt pill centered across gap
      const midX = Math.max(this.cameraX + 115, Math.min(this.cameraX + this.width - 115, (pivotX + p1.x) / 2));
      const holdY = Math.min(pivotY, p1.y) - 96 + bob;
      this.ctx.fillStyle = 'rgba(13, 17, 29, 0.84)';
      this.ctx.beginPath();
      this.ctx.roundRect(midX - 96, holdY - 15, 192, 26, 13);
      this.ctx.fill();
      this.ctx.strokeStyle = '#F5C26B';
      this.ctx.lineWidth = 1.2;
      this.ctx.stroke();
      this.ctx.fillStyle = '#FFE875';
      this.ctx.fillText('HOLD TO GROW BRIDGE', midX, holdY + 3);

      // Clear goal arrow pointing to the Golden Lotus
      const lotusX = p1.x + p1.width / 2;
      const lotusLabelX = Math.min(this.cameraX + this.width - 78, lotusX);
      const lotusY = p1.y - 42 + bob;
      this.ctx.font = '600 11px "Fredoka", sans-serif';
      this.ctx.fillStyle = 'rgba(13, 17, 29, 0.82)';
      this.ctx.beginPath();
      this.ctx.roundRect(lotusLabelX - 66, lotusY - 13, 132, 22, 11);
      this.ctx.fill();
      this.ctx.strokeStyle = 'rgba(255, 232, 117, 0.65)';
      this.ctx.lineWidth = 1;
      this.ctx.stroke();
      this.ctx.fillStyle = '#FFF9C4';
      this.ctx.fillText('LAND ON LOTUS (+2)', lotusLabelX, lotusY + 2);

      // Vector downward arrow toward lotus
      this.ctx.strokeStyle = '#FFE875';
      this.ctx.lineWidth = 1.6;
      this.ctx.beginPath();
      this.ctx.moveTo(lotusX, lotusY + 11);
      this.ctx.lineTo(lotusX, p1.y - 18);
      this.ctx.moveTo(lotusX - 4, p1.y - 22);
      this.ctx.lineTo(lotusX, p1.y - 18);
      this.ctx.lineTo(lotusX + 4, p1.y - 22);
      this.ctx.stroke();

      this.ctx.restore();
      return;
    }

    // 2. Stretching feedback (first 2 bridges OR whenever hitting MAX cap)
    if (this.state === STATES.STRETCHING && this.bridge && (this.score <= 1 || this.bridge.isAtMaxLength)) {
      this.ctx.save();
      this.ctx.font = '600 12px "Fredoka", sans-serif';
      this.ctx.textAlign = 'center';

      const tipX = Math.max(this.cameraX + 86, Math.min(this.cameraX + this.width - 86, this.bridge.pivotX + 74));
      const tipY = Math.max(82, this.bridge.pivotY - this.bridge.length - 12);
      const isMax = this.bridge.isAtMaxLength;
      const label = isMax ? 'MAX LENGTH!' : 'RELEASE TO DROP!';

      this.ctx.fillStyle = isMax ? 'rgba(196, 56, 56, 0.9)' : 'rgba(13, 17, 29, 0.84)';
      this.ctx.beginPath();
      this.ctx.roundRect(tipX - 66, tipY - 13, 132, 22, 11);
      this.ctx.fill();
      this.ctx.strokeStyle = isMax ? '#FFE082' : '#F5C26B';
      this.ctx.lineWidth = 1.1;
      this.ctx.stroke();

      this.ctx.fillStyle = '#FFFFFF';
      this.ctx.fillText(label, tipX, tipY + 2);
      this.ctx.restore();
      return;
    }

    // 3. Dynamic Tap to Flip prompt during the first 2 bridges (pure vector arrow)
    if (this.score <= 2 && this.state === STATES.WALKING && this.spirit && !this.spirit.onPillar && p1) {
      this.ctx.save();
      this.ctx.font = '600 12px "Fredoka", sans-serif';
      this.ctx.textAlign = 'center';

      const targetLeft = p1.x;
      const distToCliff = targetLeft - this.spirit.x;
      const clampCenterX = Math.max(this.cameraX + 74, Math.min(this.cameraX + this.width - 74, this.spirit.x));

      if (!this.spirit.isFlipped) {
        const bob = Math.sin(now * 0.008) * 3;
        const promptY = this.spirit.y - 52 + bob;

        this.ctx.fillStyle = 'rgba(13, 17, 29, 0.82)';
        this.ctx.beginPath();
        this.ctx.roundRect(clampCenterX - 64, promptY - 14, 128, 24, 12);
        this.ctx.fill();
        this.ctx.strokeStyle = '#FFE875';
        this.ctx.lineWidth = 1.1;
        this.ctx.stroke();

        this.ctx.fillStyle = '#FFE875';
        this.ctx.fillText('TAP TO FLIP UNDER', clampCenterX, promptY + 2);
      } else if (distToCliff < 90) {
        const bob = Math.sin(now * 0.015) * 3;
        const promptY = this.spirit.y + 42 + bob;

        this.ctx.fillStyle = 'rgba(196, 56, 56, 0.9)';
        this.ctx.beginPath();
        this.ctx.roundRect(clampCenterX - 68, promptY - 14, 136, 24, 12);
        this.ctx.fill();
        this.ctx.strokeStyle = '#FFFFFF';
        this.ctx.lineWidth = 1.2;
        this.ctx.stroke();

        this.ctx.fillStyle = '#FFFFFF';
        this.ctx.fillText('TAP TO CLIMB UP!', clampCenterX, promptY + 2);

        // Vector upward chevron
        this.ctx.strokeStyle = '#FFFFFF';
        this.ctx.lineWidth = 1.8;
        this.ctx.beginPath();
        this.ctx.moveTo(clampCenterX - 5, promptY - 18);
        this.ctx.lineTo(clampCenterX, promptY - 23);
        this.ctx.lineTo(clampCenterX + 5, promptY - 18);
        this.ctx.stroke();
      }

      this.ctx.restore();
    }
  }

  drawAtmosphereOverlay(ctx = this.ctx) {
    const vigGrad = ctx.createRadialGradient(
      this.width / 2, this.height / 2, this.width * 0.4,
      this.width / 2, this.height / 2, this.width * 0.85
    );
    vigGrad.addColorStop(0, 'rgba(0,0,0,0)');
    vigGrad.addColorStop(1, 'rgba(10, 13, 22, 0.45)');
    ctx.fillStyle = vigGrad;
    ctx.fillRect(0, 0, this.width, this.height);
  }

  /* ==========================================================================
     ANIMATION LOOP
     ========================================================================== */
  loop(currentTime) {
    const dt = Math.min((currentTime - this.lastTime) / 1000, 0.1);
    this.lastTime = currentTime;

    this.update(dt);
    this.render();

    requestAnimationFrame((t) => this.loop(t));
  }
}

// Instantiate on DOM load
window.addEventListener('DOMContentLoaded', () => {
  window.azlayGame = new LanternBridgeGame();
});
