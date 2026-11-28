import { useId } from "react";
import styles from "./Input.module.css";

function Input({
  id,
  label,
  posicaoLabel = "cima",
  erro = "",
  type = "text",
  className = "",
  "aria-describedby": descricaoExistente,
  "aria-invalid": invalidExistente,
  ...inputProps
}) {
  const idGerado = useId();
  const inputId = id || idGerado;
  const erroId = `${inputId}-erro`;

  const containerClass = [
    styles.textInput,
    styles[posicaoLabel],
    erro ? styles.withError : "",
  ]
    .filter(Boolean)
    .join(" ");

  const inputClass = [styles.inputField, className]
    .filter(Boolean)
    .join(" ");

  const descricao = [
    descricaoExistente,
    erro ? erroId : "",
  ]
    .filter(Boolean)
    .join(" ") || undefined;

  return (
    <div className={containerClass}>
      <label className={styles.label} htmlFor={inputId}>
        {label}
      </label>

      <input
        {...inputProps}
        id={inputId}
        type={type}
        className={inputClass}
        aria-invalid={erro ? true : invalidExistente}
        aria-describedby={descricao}
      />

      {erro && (
        <small id={erroId} className={styles.errorMessage}>
          {erro}
        </small>
      )}
    </div>
  );
}

export default Input;