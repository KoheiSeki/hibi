import type { ReactNode } from "react";

type AppMarkProps = {
  size?: number;
};

/**
 * アプリのマーク。円の目盛り(11 本と中心の点)を、外枠なしで、Primary の色で描く。
 *
 * アプリのアイコンと同じ図にして、ヘッダーの地に直接置く。装飾なので、
 * スクリーンリーダーには読ませない(名前は、隣の文字が伝える)。
 *
 * @param props.size - 辺の長さ(px)。既定は 28。
 */
export function AppMark({ size = 28 }: AppMarkProps): ReactNode {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 100 100"
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
    >
      <g stroke="var(--color-primary)" strokeLinecap="round" fill="none">
        <line
          x1="28.8"
          y1="71.2"
          x2="18.2"
          y2="81.8"
          strokeWidth={4.5}
          strokeOpacity={0.8}
        />
        <line
          x1="21.5"
          y1="59.3"
          x2="12.9"
          y2="62.1"
          strokeWidth={4.5}
          strokeOpacity={0.8}
        />
        <line
          x1="20.4"
          y1="45.3"
          x2="11.5"
          y2="43.9"
          strokeWidth={4.5}
          strokeOpacity={0.8}
        />
        <line
          x1="25.7"
          y1="32.4"
          x2="18.4"
          y2="27.1"
          strokeWidth={4.5}
          strokeOpacity={0.8}
        />
        <line
          x1="36.4"
          y1="23.3"
          x2="32.3"
          y2="15.3"
          strokeWidth={4.5}
          strokeOpacity={0.8}
        />
        <line x1="50.0" y1="20.0" x2="50.0" y2="5.0" strokeWidth={6} />
        <line
          x1="63.6"
          y1="23.3"
          x2="67.7"
          y2="15.3"
          strokeWidth={4.5}
          strokeOpacity={0.8}
        />
        <line
          x1="74.3"
          y1="32.4"
          x2="81.6"
          y2="27.1"
          strokeWidth={4.5}
          strokeOpacity={0.8}
        />
        <line
          x1="79.6"
          y1="45.3"
          x2="88.5"
          y2="43.9"
          strokeWidth={4.5}
          strokeOpacity={0.8}
        />
        <line
          x1="78.5"
          y1="59.3"
          x2="87.1"
          y2="62.1"
          strokeWidth={4.5}
          strokeOpacity={0.8}
        />
        <line
          x1="71.2"
          y1="71.2"
          x2="81.8"
          y2="81.8"
          strokeWidth={4.5}
          strokeOpacity={0.8}
        />
      </g>
      <circle cx="50" cy="50" r="11" fill="var(--color-primary)" />
    </svg>
  );
}
