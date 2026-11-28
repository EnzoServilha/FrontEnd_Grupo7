import styles from "./ProgressoCadastro.module.css";

function ProgressoCadastro({
  passos = [],
  lineColor = "#e2e8f0",
  etapaAtual,
  onEtapaChange,
  desabilitado = false,
}) {
  const navegavel = typeof onEtapaChange === "function";

  return (
    <div className={styles.container}>
      <div
        className={styles.caixaProgresso}
        style={{ "--quantidadeEtapas": Math.max(passos.length, 1) }}
        role="group"
        aria-label="Etapas do cadastro"
      >
        {passos.length > 1 && (
          <div
            className={styles.linhaFundo}
            style={{ background: lineColor }}
            aria-hidden="true"
          />
        )}

        {passos.map((passo, index) => {
          const numeroEtapa = index + 1;
          const atual = etapaAtual === numeroEtapa;

          const conteudo = (
            <>
              <span
                className={styles.circle}
                style={{
                  backgroundColor: passo.color || "#e2e8f0",
                  color: passo.textColor || "#000000",
                }}
                aria-hidden="true"
              >
                {numeroEtapa}
              </span>

              <span className={styles.label}>
                {passo.label}
              </span>
            </>
          );

          return navegavel ? (
            <button
              key={numeroEtapa}
              type="button"
              className={`${styles.stepItem} ${styles.stepButton}`}
              aria-label={`Etapa ${numeroEtapa}: ${passo.label}`}
              aria-current={atual ? "step" : undefined}
              disabled={desabilitado}
              onClick={() => onEtapaChange(numeroEtapa)}
            >
              {conteudo}
            </button>
          ) : (
            <div
              key={numeroEtapa}
              className={styles.stepItem}
              aria-current={atual ? "step" : undefined}
            >
              {conteudo}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default ProgressoCadastro;