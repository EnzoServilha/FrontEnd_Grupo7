import { useEffect } from "react";
import styles from "./RollbackModal.module.css";

function RollbackModal({ isOpen, onClose, onConfirm, carregando = false }) {
    useEffect(() => {
        if (!isOpen) return;
        const aoPressionarTecla = (event) => {
            if (event.key === "Escape" && !carregando) onClose();
        };
        document.addEventListener("keydown", aoPressionarTecla);
        return () => document.removeEventListener("keydown", aoPressionarTecla);
    }, [isOpen, carregando, onClose]);

    if (!isOpen) return null;

    return (
        <div
            className={styles.overlay}
            onClick={() => !carregando && onClose()}
        >
            <div
                className={styles.modal}
                role="alertdialog"
                aria-modal="true"
                aria-labelledby="rollback-titulo"
                aria-describedby="rollback-mensagem"
                onClick={(event) => event.stopPropagation()}
            >
                <h2 id="rollback-titulo" className={styles.titulo}>
                    Aviso
                </h2>

                <p id="rollback-mensagem" className={styles.mensagem}>
                    Ao realizar a ação você voltará para o período anterior, todas as
                    peças e pedidos realizados nesse período serão esquecidos pelo
                    sistema.
                </p>

                <div className={styles.acoes}>
                    <button
                        type="button"
                        className={styles.cancelar}
                        onClick={onClose}
                        disabled={carregando}
                    >
                        Cancelar
                    </button>
                    <button
                        type="button"
                        className={styles.confirmar}
                        onClick={onConfirm}
                        disabled={carregando}
                    >
                        {carregando ? "Processando..." : "Confirmar rollback"}
                    </button>
                </div>
            </div>
        </div>
    );
}

export default RollbackModal;