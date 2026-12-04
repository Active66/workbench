import React, { useEffect, useState } from 'react';
import { RANDOM_PET_NAMES } from '../constants';
import { CatSvg } from '../render/CatSvg';
import { GrowthStage, OutfitThemeId } from '../types';

interface AdoptionModalProps {
  onConfirm: (coat: OutfitThemeId, name: string) => void;
  onClose: () => void;
}

const STAGE_INFO: Record<GrowthStage, { label: string; desc: string }> = {
  mini: { label: 'Lv.1~9 mini米', desc: '奶萌蓝粉鼠耳小厨师 · 首月破冰陪伴形态' },
  xiao: { label: 'Lv.10~24 小米', desc: '满月进化持招牌大木勺 · 解锁屏幕侧壁攀爬' },
  da: { label: 'Lv.25+ 大米', desc: '半年养成完全体卷发主厨 · 全高度自由跳跃' },
};

export const AdoptionModal: React.FC<AdoptionModalProps> = ({
  onConfirm,
  onClose,
}) => {
  const [previewStage, setPreviewStage] = useState<GrowthStage>('mini');
  const [name, setName] = useState<string>('mini米');
  const [phase, setPhase] = useState<number>(0);

  useEffect(() => {
    const id = window.setInterval(() => {
      setPhase((p) => p + 1.2);
    }, 60);
    return () => window.clearInterval(id);
  }, []);

  const rollRandomName = () => {
    const candidates = RANDOM_PET_NAMES.filter((n) => n !== name);
    const next = candidates[Math.floor(Math.random() * candidates.length)] || 'mini米';
    setName(next);
  };

  return (
    <div className="cat-pet-modal-backdrop" onClick={onClose}>
      <div
        className="cat-pet-adopt-card"
        onClick={(e) => e.stopPropagation()}
      >
        <button className="cat-pet-close-x" onClick={onClose} title="稍后再拆">
          ×
        </button>

        <div className="cat-pet-adopt-header">
          <span className="cat-pet-adopt-badge">📦 小厨神快递送达</span>
          <h3>领养你的网页小伙伴「mini米」</h3>
          <p>将陪伴你从 mini米 成长为持勺小米、主厨大米！</p>
        </div>

        <div className="cat-pet-adopt-stage">
          <div className="cat-pet-stage-preview-tabs">
            {(['mini', 'xiao', 'da'] as const).map((st) => (
              <button
                key={st}
                type="button"
                className={previewStage === st ? 'active' : ''}
                onClick={() => setPreviewStage(st)}
              >
                {STAGE_INFO[st].label}
              </button>
            ))}
          </div>

          <div style={{ minHeight: 136, display: 'flex', alignItems: 'flex-end' }}>
            <CatSvg
              coat="denim"
              stage={previewStage}
              state="idle"
              facing={1}
              animPhase={phase}
            />
          </div>
          <div className="cat-pet-adopt-coat-tag">
            {STAGE_INFO[previewStage].desc}
          </div>
        </div>

        <div className="cat-pet-name-row">
          <input
            type="text"
            maxLength={10}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="给小厨神起个名字..."
            className="cat-pet-name-input"
          />
          <button
            type="button"
            className="cat-pet-dice-btn"
            onClick={rollRandomName}
            title="随机名字"
          >
            🎲 随机
          </button>
        </div>

        <button
          type="button"
          className="cat-pet-adopt-submit"
          onClick={() => onConfirm('denim', name.trim() || 'mini米')}
        >
          👨‍🍳 拆开纸箱带「{name.trim() || 'mini米'}」回家
        </button>
      </div>
    </div>
  );
};
