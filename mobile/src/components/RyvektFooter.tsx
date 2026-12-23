import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Linking, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { launchToMoon } from '@/lib/moonLaunch';
import { NIGHT, clockAt, createScene, type Actor } from '@/lib/taxiScene';
import { monoFont, sansFont, tabularNums } from '@/lib/theme';

function openExternal(url: string) {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    window.open(url, '_blank', 'noopener,noreferrer');
    return;
  }
  void Linking.openURL(url);
}

/**
 * RYVEKT 共通ネイビーフッター（#0A1230）＋「東京のタクシー隔日勤務と事前休憩」ピクセルアニメーション。
 * ryvekt-web の Footer.astro / floor-os のフッター構造に揃え、空の上端色 NIGHT と継ぎ目なく接続する。
 */
export function RyvektFooter({
  onJumpHow,
  onJumpDemo,
}: {
  onJumpHow?: () => void;
  onJumpDemo?: () => void;
}) {
  const { width } = useWindowDimensions();
  const wide = width >= 900;
  const [clockText, setClockText] = useState('19:30');
  const hostRef = useRef<ComponentRef<typeof View>>(null);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined' || !hostRef.current) return;
    const host = hostRef.current as unknown as HTMLElement;
    if (!host || typeof host.appendChild !== 'function') return;

    const canvas = document.createElement('canvas');
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', '東京のタクシー隔日勤務と事前休憩を描くピクセルアニメーション');
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.imageRendering = 'pixelated';
    host.innerHTML = '';
    host.appendChild(canvas);

    const FRAME = 1000 / 15;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)');
    const scene = createScene(canvas);
    let t = 34; // 夜の都心・事前休憩提案の直前からスタート
    let last = 0;
    let raf = 0;
    let visible = true;
    let lastClock = '';

    const draw = () => {
      scene.render(t);
      const nextClock = clockAt(t);
      if (nextClock !== lastClock) {
        lastClock = nextClock;
        setClockText(nextClock);
      }
    };

    const loop = (now: number) => {
      raf = window.requestAnimationFrame(loop);
      const dt = now - last;
      if (dt < FRAME - 2) return;
      last = now;
      t += Math.min(dt, 200) / 1000;
      draw();
    };

    // 画面内にあるときだけ動かす。動きを減らす設定では22:40の安全な事前休憩シーン1枚を静止表示
    const sync = () => {
      window.cancelAnimationFrame(raf);
      if (still.matches) t = 44.5;
      draw();
      if (visible && !still.matches) {
        last = performance.now();
        raf = window.requestAnimationFrame(loop);
      }
    };

    let io: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver(([entry]) => {
        visible = Boolean(entry?.isIntersecting);
        sync();
      });
      io.observe(canvas);
    }

    const onStillChange = () => sync();
    still.addEventListener?.('change', onStillChange);

    // タクシー・東京タワー・営業所・駅ビルを押すと、月へ飛んでいく（動きを減らす設定では飛ばさない）
    let abort: (() => void) | null = null;
    const pointAt = (e: MouseEvent) => {
      const box = canvas.getBoundingClientRect();
      const dot = box.height / canvas.height;
      // 小さいタクシーも指で押せるよう、当たり判定を 44px 相当まで広げる
      return [(e.clientX - box.left) * (canvas.width / box.width), (e.clientY - box.top) / dot, 14 / dot] as const;
    };
    const onHover = (e: MouseEvent) => {
      canvas.style.cursor = !abort && !still.matches && scene.canPick(...pointAt(e)) ? 'pointer' : '';
    };
    const fly = (actor: Actor | null) => {
      if (!actor || abort || still.matches) return;
      scene.setAway(actor.id);
      canvas.style.cursor = '';
      abort = launchToMoon(canvas, actor, () => {
        abort = null;
        scene.setAway(null);
      });
      draw();
    };
    const onPress = (e: MouseEvent) => fly(scene.pick(...pointAt(e)));
    canvas.addEventListener('mousemove', onHover);
    canvas.addEventListener('click', onPress);

    // 一番下まで来たら、東京タワーだけは自動で飛ぶ（1回の表示につき1度。毎回だとフッターが使えなくなる）
    let autoTimer = 0;
    const atBottom = () => canvas.getBoundingClientRect().bottom <= window.innerHeight + 8;
    const onScroll = () => {
      if (!atBottom()) {
        window.clearTimeout(autoTimer);
        autoTimer = 0;
      } else if (!autoTimer && !abort && !still.matches) {
        autoTimer = window.setTimeout(() => {
          autoTimer = 0;
          // キーボードでフッターのリンクを選んでいる間は飛ばさない
          if (abort || !atBottom() || host.closest('footer')?.querySelector(':focus-visible')) return;
          window.removeEventListener('scroll', onScroll, true);
          fly(scene.pickById('tower'));
        }, 900);
      }
    };
    window.addEventListener('scroll', onScroll, { capture: true, passive: true });

    let lastWidth = canvas.clientWidth;
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => {
        if (canvas.clientWidth === lastWidth) return;
        lastWidth = canvas.clientWidth;
        scene.resize();
        draw();
      });
      ro.observe(canvas);
    }

    sync();

    return () => {
      abort?.();
      window.clearTimeout(autoTimer);
      window.removeEventListener('scroll', onScroll, true);
      window.cancelAnimationFrame(raf);
      io?.disconnect();
      ro?.disconnect();
      still.removeEventListener?.('change', onStillChange);
      canvas.remove();
    };
  }, []);

  return (
    <View style={styles.footer} accessibilityRole="contentinfo">
      <View style={[styles.inner, { paddingHorizontal: wide ? 40 : 20, paddingTop: wide ? 80 : 56 }]}>
        <View style={[styles.grid, { flexDirection: wide ? 'row' : 'column' }]}>
          {/* Brand column */}
          <View style={styles.brandCol}>
            <Text style={[styles.wordmark, { fontSize: wide ? 44 : 32 }]}>RESTPILOT TAXI</Text>
            <Text style={styles.tagline}>隔日勤務の次の一手を、データで支える</Text>
            <Text style={styles.subLabel}>BY RYVEKT — TOKYO × SYDNEY</Text>
          </View>

          {/* Navigation & Links */}
          <View style={[styles.linksRow, { flexDirection: 'row', gap: wide ? 56 : 32 }]}>
            <View style={styles.linkCol}>
              {onJumpHow ? (
                <Pressable accessibilityRole="link" onPress={onJumpHow} style={styles.linkItem}>
                  <Text style={styles.linkText}>How it works</Text>
                </Pressable>
              ) : null}
              {onJumpDemo ? (
                <Pressable accessibilityRole="link" onPress={onJumpDemo} style={styles.linkItem}>
                  <Text style={styles.linkText}>Demo</Text>
                </Pressable>
              ) : null}
              <Pressable
                accessibilityRole="link"
                onPress={() => openExternal('https://ryvekt-web.pages.dev/')}
                style={styles.linkItem}
              >
                <Text style={styles.linkText}>
                  RYVEKT Web <Text style={styles.arrow}>↗︎</Text>
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="link"
                onPress={() => openExternal('https://github.com/RYVEKT/restpilot-taxi')}
                style={styles.linkItem}
              >
                <Text style={styles.linkText}>
                  GitHub <Text style={styles.arrow}>↗︎</Text>
                </Text>
              </Pressable>
            </View>

            <View style={styles.statusCol}>
              <View style={styles.statusHeader}>
                <View style={styles.statusDot} />
                <Text style={styles.statusMicro}>PRIVACY BOUNDARY</Text>
              </View>
              <Text style={styles.statusVal}>ON-DEVICE · SYNTHETIC DEMO</Text>
            </View>
          </View>
        </View>

        {/* Bottom meta bar */}
        <View style={styles.metaBar}>
          <Text style={styles.metaText}>© 2026 RYVEKT — RestPilot Taxi</Text>
          <Text style={[styles.metaText, tabularNums]}>
            Tokyo Night Shift, Taxi{' '}
            <Text style={styles.metaClock}>{clockText}</Text>
          </Text>
        </View>
      </View>

      {/* Seamless Pixel Art Canvas (top sky matches #0A1230) */}
      <View ref={hostRef} style={styles.canvasHost} />
    </View>
  );
}

const styles = StyleSheet.create({
  footer: {
    width: '100%',
    backgroundColor: NIGHT,
    overflow: 'hidden',
  },
  inner: {
    width: '100%',
    maxWidth: 1360,
    alignSelf: 'center',
  },
  grid: {
    justifyContent: 'space-between',
    gap: 40,
  },
  brandCol: {
    flex: 1,
    minWidth: 260,
  },
  wordmark: {
    fontFamily: sansFont,
    fontWeight: '600',
    letterSpacing: 4,
    color: '#FFFFFF',
    lineHeight: 48,
  },
  tagline: {
    marginTop: 18,
    fontFamily: sansFont,
    fontSize: 16,
    lineHeight: 28,
    color: '#B4C0E0',
  },
  subLabel: {
    marginTop: 6,
    fontFamily: monoFont,
    fontSize: 12,
    letterSpacing: 1.8,
    color: '#8FA0CC',
  },
  linksRow: {
    flexWrap: 'wrap',
    alignItems: 'flex-start',
  },
  linkCol: {
    minWidth: 140,
  },
  linkItem: {
    minHeight: 38,
    justifyContent: 'center',
  },
  linkText: {
    fontFamily: sansFont,
    fontSize: 15,
    color: '#FFFFFF',
  },
  arrow: {
    fontFamily: monoFont,
    fontSize: 13,
    color: '#8FA0CC',
  },
  statusCol: {
    minWidth: 180,
    paddingTop: 6,
  },
  statusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statusDot: {
    width: 6,
    height: 6,
    backgroundColor: '#4D8BFF',
  },
  statusMicro: {
    fontFamily: monoFont,
    fontSize: 11,
    letterSpacing: 1.6,
    color: '#8FA0CC',
  },
  statusVal: {
    marginTop: 8,
    fontFamily: monoFont,
    fontSize: 13,
    letterSpacing: 0.6,
    color: '#FFFFFF',
  },
  metaBar: {
    marginTop: 48,
    marginBottom: 12,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  metaText: {
    fontFamily: monoFont,
    fontSize: 12,
    color: '#8FA0CC',
  },
  metaClock: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  canvasHost: {
    width: '100%',
    minHeight: 240,
    backgroundColor: NIGHT,
  },
});
