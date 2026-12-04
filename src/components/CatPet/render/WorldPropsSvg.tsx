import React from 'react';
import { FloatingParticle } from '../types';

export const DeliveryBoxSvg: React.FC = () => (
  <svg width="92" height="84" viewBox="0 0 96 88" style={{ overflow: 'visible' }}>
    <ellipse cx="48" cy="81" rx="34" ry="5" fill="rgba(0,0,0,0.14)" />
    {/* 纸箱主体 */}
    <rect
      x="18"
      y="34"
      width="60"
      height="46"
      rx="6"
      fill="#d99b66"
      stroke="#7f4f24"
      strokeWidth="2.4"
    />
    <rect x="54" y="34" width="24" height="46" rx="4" fill="rgba(0,0,0,0.08)" />
    {/* 偷偷探出的迷你厨师帽与小圆耳剪影 */}
    <circle cx="38" cy="30" r="6" fill="#9fb9d9" stroke="#4a352c" strokeWidth="1.6" />
    <circle cx="58" cy="30" r="6" fill="#9fb9d9" stroke="#4a352c" strokeWidth="1.6" />
    <path
      d="M 41 33 Q 38 22 48 21 Q 58 22 55 33 Z"
      fill="#ffffff"
      stroke="#4a352c"
      strokeWidth="1.8"
    />

    <polygon
      points="14,35 48,29 46,41 12,43"
      fill="#e6b17e"
      stroke="#7f4f24"
      strokeWidth="2.2"
      strokeLinejoin="round"
    />
    <polygon
      points="82,35 48,29 50,41 84,43"
      fill="#c98a55"
      stroke="#7f4f24"
      strokeWidth="2.2"
      strokeLinejoin="round"
    />

    {/* 小饭团贴纸与透气孔 */}
    <rect x="27" y="50" width="22" height="16" rx="4" fill="#fff8f0" stroke="#b07d52" strokeWidth="1.2" />
    <polygon points="38,53 32,63 44,63" fill="#ffffff" stroke="#4a352c" strokeWidth="1.2" strokeLinejoin="round" />
    <rect x="35.5" y="60" width="5" height="3" fill="#2d2926" />

    <circle cx="63" cy="54" r="2.5" fill="#583101" />
    <circle cx="70" cy="54" r="2.5" fill="#583101" />
  </svg>
);

export const FoodPropSvg: React.FC<{ kind: 'kibble' | 'fish' }> = ({ kind }) => {
  if (kind === 'fish') {
    // 黄金蛋包饭 / 招牌饭团套餐
    return (
      <svg width="46" height="32" viewBox="0 0 48 34">
        <ellipse cx="24" cy="29" rx="18" ry="3.5" fill="rgba(0,0,0,0.13)" />
        <ellipse cx="24" cy="24" rx="19" ry="7" fill="#ffffff" stroke="#64748b" strokeWidth="1.6" />
        <ellipse cx="24" cy="20" rx="13" ry="7.5" fill="#fbbf24" stroke="#92400e" strokeWidth="1.7" />
        {/* 番茄酱爱心点缀 */}
        <path d="M 18 19 Q 21 16 24 19 Q 27 16 30 19" fill="none" stroke="#ef4444" strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="34" cy="14" r="2" fill="#fde047" />
      </svg>
    );
  }

  // 香喷喷白米饭小碗
  return (
    <svg width="44" height="30" viewBox="0 0 48 32">
      <ellipse cx="24" cy="28" rx="17" ry="3.5" fill="rgba(0,0,0,0.13)" />
      {/* 冒尖白米饭 */}
      <path
        d="M 12 16 Q 18 6 24 8 Q 30 6 36 16 Z"
        fill="#ffffff"
        stroke="#4a352c"
        strokeWidth="1.6"
      />
      <circle cx="24" cy="12" r="1.3" fill="#4a352c" />
      <circle cx="21" cy="14" r="1" fill="#cbd5e1" />
      {/* 蓝白陶瓷饭碗 */}
      <path
        d="M 10 16 L 38 16 L 33 26 Q 24 28 15 26 Z"
        fill="#93c5fd"
        stroke="#1e3a8a"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <line x1="12" y1="20" x2="36" y2="20" stroke="#ffffff" strokeWidth="1.5" />
    </svg>
  );
};

export const YarnBallSvg: React.FC<{ rotation: number }> = ({ rotation }) => (
  <svg width="34" height="34" viewBox="0 0 36 36" style={{ overflow: 'visible' }}>
    <g transform={`translate(18, 18) rotate(${rotation}) translate(-18, -18)`}>
      {/* 弹跳糯米面团球 */}
      <circle cx="18" cy="18" r="13" fill="#fff7ed" stroke="#92400e" strokeWidth="1.8" />
      <path d="M 8 15 Q 18 10 28 16" fill="none" stroke="#fed7aa" strokeWidth="2" />
      <circle cx="14" cy="18" r="1.5" fill="#4a352c" />
      <circle cx="22" cy="18" r="1.5" fill="#4a352c" />
      <path d="M 16 21 Q 18 23 20 21" fill="none" stroke="#4a352c" strokeWidth="1.4" strokeLinecap="round" />
    </g>
  </svg>
);

export const LitterBoxSvg: React.FC = () => (
  /* 临时待清洗小煎锅与餐具 */
  <svg width="70" height="52" viewBox="0 0 74 54" style={{ overflow: 'visible' }}>
    <ellipse cx="34" cy="48" rx="26" ry="4" fill="rgba(0,0,0,0.12)" />
    {/* 平底锅手柄 */}
    <path d="M 48 34 L 68 25" stroke="#475569" strokeWidth="5.5" strokeLinecap="round" />
    {/* 平底锅身 */}
    <path
      d="M 10 30 L 54 30 L 50 44 Q 32 47 14 44 Z"
      fill="#64748b"
      stroke="#1e293b"
      strokeWidth="2"
      strokeLinejoin="round"
    />
    <ellipse cx="32" cy="30" rx="22" ry="6" fill="#94a3b8" stroke="#1e293b" strokeWidth="1.8" />
    {/* 泡沫与小污渍暗示待清理 */}
    <circle cx="24" cy="29" r="3.4" fill="#fef3c7" stroke="#b45309" strokeWidth="1" />
    <circle cx="37" cy="31" r="2.8" fill="#fef3c7" stroke="#b45309" strokeWidth="1" />
    <path d="M 25 19 Q 23 13 26 8" fill="none" stroke="#94a3b8" strokeWidth="1.6" strokeLinecap="round" />
    <path d="M 38 20 Q 40 14 37 9" fill="none" stroke="#94a3b8" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);

export const ParticleView: React.FC<{ particle: FloatingParticle }> = ({ particle }) => {
  switch (particle.kind) {
    case 'heart':
      return (
        <svg width="20" height="20" viewBox="0 0 24 24">
          <path
            d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"
            fill="#fb6f92"
          />
        </svg>
      );
    case 'fur':
      /* 拍面粉时的软白小粉扑云朵 */
      return (
        <svg width="18" height="18" viewBox="0 0 22 22">
          <circle cx="8" cy="11" r="4.5" fill="#ffffff" opacity="0.95" stroke="#e2e8f0" strokeWidth="1" />
          <circle cx="13" cy="10" r="4" fill="#ffffff" opacity="0.95" stroke="#e2e8f0" strokeWidth="1" />
          <circle cx="11" cy="14" r="3.5" fill="#ffffff" opacity="0.95" />
        </svg>
      );
    case 'fish':
      return <span style={{ fontSize: '15px', fontWeight: 700, color: '#d97706' }}>+🍙</span>;
    case 'zzz':
      return <span style={{ fontSize: '13px', fontWeight: 700, color: '#6366f1' }}>zZz</span>;
    case 'sparkle':
    default:
      return (
        <svg width="18" height="18" viewBox="0 0 24 24">
          <polygon points="12,2 14.5,9.5 22,12 14.5,14.5 12,22 9.5,14.5 2,12 9.5,9.5" fill="#fbbf24" />
        </svg>
      );
  }
};
