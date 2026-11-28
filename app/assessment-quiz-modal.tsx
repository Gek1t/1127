"use client";

import { useEffect } from "react";
import { ArrowLeft, ArrowRight, Check, X } from "lucide-react";
import type { Dimension } from "./club-domain";
import "./assessment-quiz-modal.css";

export type QuizQuestionItem = {
  id: string;
  dimension: Dimension;
  title: string;
  context?: string;
  options: string[];
  illustration?: boolean;
  illustratedOptions?: boolean;
};

export type AssessmentQuizModalProps = {
  questions: QuizQuestionItem[];
  question: QuizQuestionItem;
  step: number;
  answers: Record<string, number>;
  busy: boolean;
  error: string;
  visibilityNotice: string;
  categoryNames: Record<Dimension, string>;
  getImageSrc: (id: string, slot?: "stem" | number) => string;
  onSelectStep: (index: number) => void;
  onSelectAnswer: (questionId: string, optionIndex: number) => void;
  onPrev: () => void;
  onNext: () => void;
  onSubmit: () => void;
  onClose: () => void;
};

export default function AssessmentQuizModal({
  questions,
  question,
  step,
  answers,
  busy,
  error,
  visibilityNotice,
  categoryNames,
  getImageSrc,
  onSelectStep,
  onSelectAnswer,
  onPrev,
  onNext,
  onSubmit,
  onClose,
}: AssessmentQuizModalProps) {
  const total = questions.length;
  const answeredCount = Object.keys(answers).length;
  const currentAnswer = answers[question.id];
  const isLastStep = step === total - 1;
  const hasVisualStem = Boolean(question.illustration || question.context);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [busy, onClose]);

  return (
    <div className="aq-overlay">
      <div
        className="aq-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="aq-question-title"
        data-testid="assessment-quiz-modal"
      >
        <section className="aq-left" aria-label="题目与作答进度">
          <div className="aq-left-top">
            <div className="aq-meta-row">
              <div className="aq-meta-lead">
                <span className="aq-meta-kicker">思维快照</span>
                <span className="aq-meta-sep" aria-hidden="true">·</span>
                <span className="aq-meta-category">
                  {categoryNames[question.dimension]}
                </span>
              </div>
              <span
                className="aq-meta-count"
                aria-label={`第 ${step + 1} 题，共 ${total} 题`}
              >
                {String(step + 1).padStart(2, "0")} / {String(total).padStart(2, "0")}
              </span>
            </div>

            <nav className="aq-rail" aria-label="题目导航">
              <span className="aq-rail-track" aria-hidden="true" />
              {questions.map((item, index) => {
                const isActive = step === index;
                const isDone = answers[item.id] !== undefined;
                const stateClass = isActive
                  ? "is-active"
                  : isDone
                    ? "is-done"
                    : "";
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`aq-rail-step ${stateClass}`.trim()}
                    onClick={() => onSelectStep(index)}
                    aria-label={`查看第${index + 1}题，${categoryNames[item.dimension]}${isDone ? "（已作答）" : ""}`}
                    aria-current={isActive ? "step" : undefined}
                  >
                    <span className="aq-rail-node" aria-hidden="true">
                      {isDone && !isActive ? (
                        <Check size={9} strokeWidth={3} />
                      ) : (
                        <span className="aq-rail-dot" />
                      )}
                    </span>
                    <span className="aq-rail-num">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div
            key={question.id}
            className={`aq-question-stage${hasVisualStem ? " has-visual" : ""}`}
          >
            <h2 id="aq-question-title" className="aq-title">
              {question.title}
            </h2>

            {question.context && (
              <pre className="aq-context">{question.context}</pre>
            )}

            {question.illustration && (
              <div className="aq-diagram-frame">
                <img
                  className="aq-diagram-img"
                  src={getImageSrc(question.id)}
                  alt="本题图示"
                  referrerPolicy="no-referrer"
                />
              </div>
            )}
          </div>

          <p className="aq-footnote">
            不考专业知识，请按你的理解选择最符合题意的一项。关闭后题目保留，未提交的选项不会保存。
          </p>
        </section>

        <section className="aq-right" aria-label="选项与提交操作">
          <div className="aq-right-top">
            <span className="aq-right-hint">请选择一项</span>
            <button
              type="button"
              className="aq-close-btn"
              onClick={onClose}
              aria-label="关闭测评"
              disabled={busy}
            >
              <X size={18} />
            </button>
          </div>

          <div className="aq-options-stage">
            <div
              key={`${question.id}-options`}
              className={
                "aq-options" +
                (question.illustratedOptions ? " is-illustrated" : "")
              }
              role="radiogroup"
              aria-labelledby="aq-question-title"
            >
              {question.options.map((optionText, optionIndex) => {
                const isChosen = currentAnswer === optionIndex;
                const letter = String.fromCharCode(65 + optionIndex);
                return (
                  <label
                    key={optionIndex}
                    className={`aq-option${isChosen ? " is-chosen" : ""}`}
                  >
                    <input
                      type="radio"
                      className="aq-sr-input"
                      name={question.id}
                      checked={isChosen}
                      onChange={() => onSelectAnswer(question.id, optionIndex)}
                    />
                    <span className="aq-keycap" aria-hidden="true">
                      {letter}
                    </span>
                    {question.illustratedOptions ? (
                      <span className="aq-choice-media">
                        <img
                          className="aq-choice-img"
                          src={getImageSrc(question.id, optionIndex)}
                          alt={optionText}
                          referrerPolicy="no-referrer"
                        />
                      </span>
                    ) : (
                      <span className="aq-option-text">{optionText}</span>
                    )}
                    <span className="aq-option-check" aria-hidden="true">
                      <Check size={16} strokeWidth={2.4} />
                    </span>
                  </label>
                );
              })}
            </div>

            {error && (
              <div className="aq-alert is-error" role="alert">
                {error}
              </div>
            )}
            {visibilityNotice && (
              <p className="aq-alert is-notice" role="status">
                {visibilityNotice}
              </p>
            )}
          </div>

          <footer className="aq-footer">
            <button
              type="button"
              className="aq-btn-ghost"
              disabled={step === 0 || busy}
              onClick={onPrev}
            >
              <ArrowLeft size={15} aria-hidden="true" />
              <span>上一题</span>
            </button>

            <span className="aq-progress-count">
              已选 {answeredCount} / {total} 题
            </span>

            {!isLastStep ? (
              <button
                type="button"
                className="aq-btn-primary"
                disabled={currentAnswer === undefined || busy}
                onClick={onNext}
              >
                <span>下一题</span>
                <ArrowRight size={15} aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                className="aq-btn-primary"
                disabled={busy || answeredCount !== total}
                onClick={onSubmit}
              >
                <span>{busy ? "正在生成…" : "提交并查看画像"}</span>
                <ArrowRight size={15} aria-hidden="true" />
              </button>
            )}
          </footer>
        </section>
      </div>
    </div>
  );
}
