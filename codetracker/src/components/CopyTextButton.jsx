import { useEffect, useRef, useState } from "react";
import { useFeedback } from "./FeedbackProvider";
import styles from "./CopyTextButton.module.css";

function CopyTextButton({ value, label = "Copiar nota fiscal" }) {
  const { showError } = useFeedback();
  const [copiado, setCopiado] = useState(false);
  const temporizador = useRef(null);
  const texto = String(value ?? "").trim();
  const desabilitado = !texto || texto === "---";

  useEffect(() => () => clearTimeout(temporizador.current), []);

  const copiar = async () => {
    if (desabilitado) return;

    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(true);
      clearTimeout(temporizador.current);
      temporizador.current = setTimeout(() => setCopiado(false), 1500);
    } catch (error) {
      console.error("Erro ao copiar texto:", error);
      showError("Não foi possível copiar a nota fiscal. Tente novamente.");
    }
  };

  return (
    <button
      type="button"
      className={styles.copyButton}
      disabled={desabilitado}
      onClick={copiar}
      aria-label={copiado ? "Nota fiscal copiada" : label}
      title={copiado ? "Copiado!" : label}
    >
      <svg
        viewBox="0 -960 960 960"
        width="16"
        height="16"
        fill="currentColor"
        aria-hidden="true"
      >
        <path d="M360-240q-33 0-56.5-23.5T280-320v-480q0-33 23.5-56.5T360-880h360q33 0 56.5 23.5T800-800v480q0 33-23.5 56.5T720-240H360Zm0-80h360v-480H360v480ZM200-80q-33 0-56.5-23.5T120-160v-560h80v560h440v80H200Zm160-240v-480 480Z" />
      </svg>
      {copiado ? "Copiado!" : "Copiar"}
    </button>
  );
}

export default CopyTextButton;
