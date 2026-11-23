import { useEffect, useId, useRef } from "react";
import styles from "./ConfirmarEndereco.module.css";

export default function ConfirmarEndereco({
  aberto,
  diferencas = [],
  aviso = "",
  onRevisar,
  onContinuar,
}) {
  const dialogRef = useRef(null);
  const tituloId = useId();
  const descricaoId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;

    if (aberto && !dialog.open) {
      dialog.showModal();
    } else if (!aberto && dialog.open) {
      dialog.close();
    }

    return () => {
      if (dialog.open) dialog.close();
    };
  }, [aberto]);

  return (
    <dialog
      ref={dialogRef}
      className={styles.modal}
      aria-labelledby={tituloId}
      aria-describedby={descricaoId}
      onCancel={(event) => {
        event.preventDefault();
        onRevisar();
      }}
    >
      <h2 id={tituloId}>Conferir endereço</h2>

      <p id={descricaoId}>
        {aviso ||
          "Alguns campos do endereço diferem do resultado da consulta pelo CEP. Deseja salvar os dados como foram preenchidos?"}
      </p>

      {diferencas.length > 0 && (
        <ul className={styles.lista}>
          {diferencas.map(({ campo, label, informado, encontrado }) => (
            <li key={campo}>
              <strong>{label}</strong>

              <span>
                Informado: {informado || "Não informado"}
              </span>

              <span>
                Consulta pelo CEP: {encontrado || "Não disponível"}
              </span>
            </li>
          ))}
        </ul>
      )}

      <div className={styles.acoes}>
        <button
          type="button"
          className={styles.revisar}
          onClick={onRevisar}
          autoFocus
        >
          Voltar e revisar
        </button>

        <button
          type="button"
          className={styles.continuar}
          onClick={onContinuar}
        >
          Continuar e salvar
        </button>
      </div>
    </dialog>
  );
}