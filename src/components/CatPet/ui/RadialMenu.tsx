import React, { useState } from 'react';
import { getStageLabel, type PetProgressState } from '../constants';
import { ActiveToolMode, CatSaveData } from '../types';

interface RadialMenuProps {
  anchorX: number;
  anchorY: number;
  saveData: CatSaveData;
  progress: PetProgressState;
  activeTool: ActiveToolMode;
  onFeed: (kind: 'kibble' | 'fish') => void;
  onSelectLaser: () => void;
  onThrowYarn: () => void;
  onSelectBrush: () => void;
  onToggleSleep: () => void;
  onClose: () => void;
}

const IconUtensils = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2" />
    <path d="M7 2v20" />
    <path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7" />
  </svg>
);

const IconSparkles = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z" />
  </svg>
);

const IconGamepad = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="6" x2="10" y1="12" y2="12" />
    <line x1="8" x2="8" y1="10" y2="14" />
    <line x1="15" x2="15.01" y1="13" y2="13" />
    <line x1="18" x2="18.01" y1="11" y2="11" />
    <rect width="20" height="12" x="2" y="6" rx="2" />
  </svg>
);

const IconMoon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
  </svg>
);

const IconX = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M18 6 6 18" />
    <path d="m6 6 12 12" />
  </svg>
);

const IconChevronDown = ({ open }: { open: boolean }) => (
  <svg
    width="12"
    height="12"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    style={{
      transform: open ? 'rotate(180deg)' : 'rotate(0deg)',
      transition: 'transform 150ms ease',
      opacity: 0.6,
    }}
  >
    <path d="m6 9 6 6 6-6" />
  </svg>
);

export const RadialMenu: React.FC<RadialMenuProps> = ({
  anchorX,
  anchorY,
  saveData,
  progress,
  activeTool,
  onFeed,
  onSelectLaser,
  onThrowYarn,
  onSelectBrush,
  onToggleSleep,
  onClose,
}) => {
  const [subMenu, setSubMenu] = useState<'none' | 'feed' | 'toy'>('none');

  const vw = typeof window !== 'undefined' ? window.innerWidth : 1024;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 768;

  const panelW = 296;
  const panelH = subMenu === 'none' ? 268 : 348;
  const charHalfW = 72;

  let left = anchorX - charHalfW - panelW;
  let top = Math.max(16, Math.min(vh - panelH - 16, anchorY - panelH + 46));

  if (left < 16) {
    const tryRight = anchorX + charHalfW;
    if (tryRight + panelW <= vw - 16) {
      left = tryRight;
    } else {
      left = Math.max(16, Math.min(vw - panelW - 16, anchorX - panelW / 2));
      top = Math.max(16, Math.min(vh - panelH - 16, anchorY - 120 - panelH));
    }
  }

  const expPct = Math.min(
    100,
    Math.round((progress.levelProgressExp / progress.nextLevelNeed) * 100)
  );

  const statRows = [
    { key: 'hunger', label: '饱食', value: saveData.stats.hunger, cls: 'hunger' },
    { key: 'mood', label: '心情', value: saveData.stats.mood, cls: 'mood' },
    { key: 'clean', label: '整洁', value: saveData.stats.cleanliness, cls: 'clean' },
    { key: 'energy', label: '精力', value: saveData.stats.energy, cls: 'energy' },
  ];

  return (
    <div className="cat-pet-radial-overlay" onClick={onClose}>
      <div
        className="sh-popover-card"
        style={{ left, top, width: panelW }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="玩偶状态与互动面板"
      >
        <div className="sh-card-header">
          <div className="sh-title-group">
            <span className="sh-card-title">{saveData.name}</span>
            <span className="sh-badge-secondary">
              Lv.{progress.level} · {getStageLabel(progress.stage)}
            </span>
          </div>
          <div className="sh-header-right">
            <span className="sh-coin-pill" title="小饭团货币">
              <span>🍙</span>
              <span>{saveData.fishCoins}</span>
            </span>
            <button
              type="button"
              className="sh-icon-btn"
              onClick={onClose}
              aria-label="关闭面板"
            >
              <IconX />
            </button>
          </div>
        </div>

        <div className="sh-exp-section">
          <div className="sh-exp-meta">
            <span>任务成长值（总计 {progress.totalGrowth}）</span>
            <span className="sh-tabular">
              {progress.levelProgressExp} / {progress.nextLevelNeed}
            </span>
          </div>
          <div className="sh-progress-track">
            <div className="sh-progress-indicator exp" style={{ width: `${expPct}%` }} />
          </div>
          {progress.nextStageTarget && (
            <div className="sh-exp-meta" style={{ fontSize: '11px', opacity: 0.85 }}>
              <span>
                距进化「{progress.nextStageTarget.label}」(Lv.
                {progress.nextStageTarget.targetLevel})
              </span>
              <span className="sh-tabular">
                还差 {progress.nextStageTarget.remainPoints} 点
              </span>
            </div>
          )}
        </div>

        <div className="sh-stats-grid">
          {statRows.map((row) => (
            <div key={row.key} className="sh-stat-cell">
              <div className="sh-stat-head">
                <span className="sh-stat-label">{row.label}</span>
                <span className="sh-stat-val sh-tabular">{row.value}%</span>
              </div>
              <div className="sh-progress-track thin">
                <div
                  className={`sh-progress-indicator ${row.cls}`}
                  style={{ width: `${row.value}%` }}
                />
              </div>
            </div>
          ))}
        </div>

        <div className="sh-separator" />

        <div className="sh-actions-grid">
          <button
            type="button"
            className={`sh-btn-outline ${subMenu === 'feed' ? 'active' : ''}`}
            onClick={() => setSubMenu((m) => (m === 'feed' ? 'none' : 'feed'))}
          >
            <span className="sh-btn-inner">
              <IconUtensils />
              <span>投喂</span>
            </span>
            <IconChevronDown open={subMenu === 'feed'} />
          </button>

          <button
            type="button"
            className={`sh-btn-outline ${
              subMenu === 'toy' || activeTool === 'laser' ? 'active' : ''
            }`}
            onClick={() => setSubMenu((m) => (m === 'toy' ? 'none' : 'toy'))}
          >
            <span className="sh-btn-inner">
              <IconGamepad />
              <span>玩耍</span>
            </span>
            <IconChevronDown open={subMenu === 'toy'} />
          </button>

          <button
            type="button"
            className={`sh-btn-outline ${activeTool === 'brush' ? 'active' : ''}`}
            onClick={() => {
              onSelectBrush();
              onClose();
            }}
          >
            <span className="sh-btn-inner">
              <IconSparkles />
              <span>拍粉护理</span>
            </span>
          </button>

          <button
            type="button"
            className="sh-btn-outline"
            onClick={() => {
              onToggleSleep();
              onClose();
            }}
          >
            <span className="sh-btn-inner">
              <IconMoon />
              <span>免打扰睡眠</span>
            </span>
          </button>
        </div>

        {subMenu === 'feed' && (
          <div className="sh-subtray">
            <button
              type="button"
              className="sh-sub-item"
              onClick={() => {
                onFeed('kibble');
                onClose();
              }}
            >
              <span>🍚 热腾腾白米饭</span>
              <span className="sh-sub-meta">免费</span>
            </button>
            <button
              type="button"
              className="sh-sub-item"
              disabled={saveData.fishCoins < 5}
              onClick={() => {
                onFeed('fish');
                onClose();
              }}
            >
              <span>🍛 黄金蛋包饭</span>
              <span className="sh-sub-meta">-5 🍙</span>
            </button>
          </div>
        )}

        {subMenu === 'toy' && (
          <div className="sh-subtray">
            <button
              type="button"
              className="sh-sub-item"
              onClick={() => {
                onSelectLaser();
                onClose();
              }}
            >
              <span>🔴 追逐小红点</span>
              <span className="sh-sub-meta">飞扑互动</span>
            </button>
            <button
              type="button"
              className="sh-sub-item"
              onClick={() => {
                onThrowYarn();
                onClose();
              }}
            >
              <span>🍡 抛弹跳糯米团</span>
              <span className="sh-sub-meta">物理弹跳</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
