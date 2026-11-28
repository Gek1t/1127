"use client";

import { CSSProperties, useState } from "react";
import { ArrowRight, Plus } from "lucide-react";
import { CLOSING_FAQS } from "./editorial-acts";

export default function EditorialFaq({
  onAskBot,
  onNavigate,
}: {
  onAskBot: (question: string) => void;
  onNavigate: (view: string) => void;
}) {
  const [openId, setOpenId] = useState<string | null>(CLOSING_FAQS[0].id);

  return (
    <section
      className="ed-band ed-faq-band"
      aria-labelledby="ed-faq-heading"
    >
      <div className="ed-faq-sticky" data-ed-reveal="up">
        <p className="ed-eyebrow">常见疑问 · COMMON QUESTIONS</p>
        <h2 id="ed-faq-heading">
          加入前，
          <br />
          大家最常问的四件事。
        </h2>
        <p className="ed-faq-lead">
          没找到你想问的？直接把问题抛给 24 小时在线的招新助手，或联系社团负责人。
        </p>
        <button
          type="button"
          className="ed-link-arrow"
          onClick={() => onNavigate("recruitment")}
        >
          直接问招新助手 <ArrowRight size={15} aria-hidden="true" />
        </button>
      </div>

      <div className="ed-faq-list">
        {CLOSING_FAQS.map((item, idx) => {
          const isOpen = openId === item.id;
          return (
            <div
              key={item.id}
              data-ed-reveal="up"
              style={
                { "--ed-reveal-delay": `${60 + idx * 75}ms` } as CSSProperties
              }
              className={`ed-faq-item${isOpen ? " open" : ""}`}
            >
              <button
                type="button"
                className="ed-faq-trigger"
                aria-expanded={isOpen}
                aria-controls={`ed-faq-panel-${item.id}`}
                onClick={() => setOpenId(isOpen ? null : item.id)}
              >
                <span>{item.question}</span>
                <Plus
                  size={17}
                  className={`ed-faq-plus${isOpen ? " rotated" : ""}`}
                  aria-hidden="true"
                />
              </button>
              <div
                id={`ed-faq-panel-${item.id}`}
                className={`ed-faq-answer-wrap${isOpen ? " open" : ""}`}
                aria-hidden={!isOpen}
              >
                <div className="ed-faq-answer-inner">
                  <div className="ed-faq-answer">
                    <p>{item.answer}</p>
                    <button
                      type="button"
                      className="ed-micro-link"
                      tabIndex={isOpen ? 0 : -1}
                      onClick={() => onAskBot(item.followUpPrompt)}
                    >
                      继续向招新助手追问 <ArrowRight size={14} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
