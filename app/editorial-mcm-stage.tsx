"use client";

import { CSSProperties, RefObject, useState } from "react";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import {
  MCM_FLOW_STEPS,
  MCM_SPECTRUM_DIMENSIONS,
  getMcmDimensionById,
} from "./editorial-acts";

export default function EditorialMcmStage({
  memberDestination,
  hasProfile,
  onNavigate,
  stageRef,
}: {
  memberDestination: "password" | "member" | "join" | "login";
  hasProfile: boolean;
  onNavigate: (view: string) => void;
  stageRef?: RefObject<HTMLElement | null>;
}) {
  const [selectedId, setSelectedId] = useState(MCM_SPECTRUM_DIMENSIONS[0].id);
  const activeDim = getMcmDimensionById(selectedId);

  const handleKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      const next =
        MCM_SPECTRUM_DIMENSIONS[(index + 1) % MCM_SPECTRUM_DIMENSIONS.length];
      setSelectedId(next.id);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      const prev =
        MCM_SPECTRUM_DIMENSIONS[
          (index - 1 + MCM_SPECTRUM_DIMENSIONS.length) %
            MCM_SPECTRUM_DIMENSIONS.length
        ];
      setSelectedId(prev.id);
    }
  };

  return (
    <section
      ref={stageRef}
      className="ed-mcm-stage"
      aria-labelledby="ed-mcm-stage-heading"
    >
      <div
        className="ed-mcm-prism-line"
        aria-hidden="true"
        data-ed-reveal="scale-x"
      />
      <div className="ed-mcm-stage-inner">
        <div className="ed-mcm-stage-head" data-ed-reveal="up">
          <div>
            <p className="ed-mcm-kicker">
              MCM / ICM 2027 · 社团独家互补组队系统
            </p>
            <h2 id="ed-mcm-stage-heading">
              不按总分排位，
              <br />
              用思考方式找合拍的队友。
            </h2>
          </div>
          <p className="ed-mcm-lead">
            很多比赛不是输在不会写代码，而是 96 小时高压赛程里节奏错位。从 100 道原创题库五类各随机抽 2 题，用思维光谱帮你发现真正互补的建模、编程与写作搭档。
          </p>
        </div>

        {/* 5-Dimension Horizontal Optical Spectrum Ruler (ZERO Pentagon/Radar Chart!) */}
        <div
          className="ed-spectrum-shell"
          data-ed-reveal="up"
          style={{ "--ed-reveal-delay": "100ms" } as CSSProperties}
        >
          <div
            className="ed-spectrum-ruler"
            role="tablist"
            aria-label="美赛五维思考方式光谱"
          >
            {MCM_SPECTRUM_DIMENSIONS.map((dim, idx) => {
              const isSelected = dim.id === activeDim.id;
              return (
                <button
                  key={dim.id}
                  id={`ed-spectrum-tab-${dim.id}`}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  aria-controls={`ed-spectrum-panel-${dim.id}`}
                  tabIndex={isSelected ? 0 : -1}
                  className={`ed-spectrum-notch${isSelected ? " active" : ""}`}
                  onClick={() => setSelectedId(dim.id)}
                  onMouseEnter={() => setSelectedId(dim.id)}
                  onKeyDown={(e) => handleKeyDown(e, idx)}
                >
                  <span
                    className="ed-spectrum-tick"
                    style={{
                      backgroundColor: isSelected ? dim.prismColor : undefined,
                    }}
                    aria-hidden="true"
                  />
                  <span className="ed-spectrum-num">{dim.num}</span>
                  <strong>{dim.name}</strong>
                  <small>{dim.shortNote}</small>
                </button>
              );
            })}
          </div>

          <div
            id={`ed-spectrum-panel-${activeDim.id}`}
            role="tabpanel"
            aria-labelledby={`ed-spectrum-tab-${activeDim.id}`}
            className="ed-spectrum-readout-host"
          >
            <div key={activeDim.id} className="ed-spectrum-readout ed-spectrum-readout-enter">
              <div className="ed-spectrum-readout-left">
                <span className="ed-spectrum-readout-tag">
                  聚焦维度 {activeDim.num} · {activeDim.name}
                </span>
                <h3>{activeDim.roleTitle}</h3>
                <p>{activeDim.roleDesc}</p>
              </div>
              <div className="ed-spectrum-readout-right">
                <span className="ed-spectrum-fit-label">互补搭档建议</span>
                <p>{activeDim.teamFit}</p>
              </div>
            </div>
          </div>
        </div>

        {/* 3-Step Closed-Loop Process + Clear Actions */}
        <div className="ed-mcm-stage-foot">
          <ol className="ed-mcm-steps">
            {MCM_FLOW_STEPS.map((item, idx) => (
              <li
                key={item.step}
                data-ed-reveal="up"
                style={
                  { "--ed-reveal-delay": `${90 + idx * 85}ms` } as CSSProperties
                }
              >
                <span className="ed-mcm-step-code">{item.step}</span>
                <strong>{item.title}</strong>
                <small>{item.note}</small>
              </li>
            ))}
          </ol>

          <div
            className="ed-mcm-actions"
            data-ed-reveal="up"
            style={{ "--ed-reveal-delay": "160ms" } as CSSProperties}
          >
            <button
              type="button"
              className="ed-btn-cobalt"
              onClick={() => onNavigate("mcm")}
            >
              进入 2027 美赛专区
              <ArrowUpRight size={16} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="ed-btn-ink-outline"
              onClick={() => onNavigate("matching")}
            >
              进入互补匹配池
              <ArrowRight size={15} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="ed-mcm-text-link"
              onClick={() => onNavigate(memberDestination)}
            >
              {hasProfile ? "查看我的组队进度" : "成员登录测一测"}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
