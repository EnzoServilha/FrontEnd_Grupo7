import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import styles from "./FeedbackProvider.module.css";

const FeedbackContext = createContext(null);

function FeedbackDialog({ feedback, onClose }) {
  const closeButton = useRef(null);

  useEffect(() => {
    if (!feedback) return undefined;

    closeButton.current?.focus();
    const handleKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [feedback, onClose]);

  if (!feedback) return null;

  const isError = feedback.type === "error";
  const title = feedback.title || (isError ? "Não foi possível concluir" : "Concluído");

  return (
    <div className={styles.overlay}>
      <section
        aria-describedby="app-feedback-message"
        aria-labelledby="app-feedback-title"
        aria-modal="true"
        className={`${styles.dialog} ${isError ? styles.error : styles.success}`}
        role={isError ? "alertdialog" : "dialog"}
      >
        <div aria-hidden="true" className={styles.icon}>
          {isError ? "!" : "✓"}
        </div>
        <h2 id="app-feedback-title" className={styles.title}>{title}</h2>
        <p id="app-feedback-message" className={styles.message}>{feedback.message}</p>
        <button ref={closeButton} className={styles.closeButton} onClick={onClose}>
          Fechar
        </button>
      </section>
    </div>
  );
}

export function FeedbackProvider({ children }) {
  const [feedback, setFeedback] = useState(null);
  const closeFeedback = useCallback(() => setFeedback(null), []);
  const showError = useCallback(
    (message, title) => setFeedback({ type: "error", message, title }),
    [],
  );
  const showSuccess = useCallback(
    (message, title) => setFeedback({ type: "success", message, title }),
    [],
  );

  return (
    <FeedbackContext.Provider value={{ showError, showSuccess }}>
      {children}
      <FeedbackDialog feedback={feedback} onClose={closeFeedback} />
    </FeedbackContext.Provider>
  );
}

export function useFeedback() {
  const context = useContext(FeedbackContext);
  if (!context) {
    throw new Error("useFeedback deve ser usado dentro de FeedbackProvider.");
  }
  return context;
}
