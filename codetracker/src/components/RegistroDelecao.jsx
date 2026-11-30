import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "../provider/api";
import { useFeedback } from "./FeedbackProvider";
import Table from "./Table";
import styles from "./RegistroDelecao.module.css";

const placeholder = "---";

// Ajuste os nomes dos campos se o JSON do seu back for diferente
const ENTIDADES = {
    itens: {
        rotulo: "Peças",
        rota: "/itens",
        colunas: [
            ["Código interno", (r) => r.codigoInterno],
            ["Descrição", (r) => r.descricao],
            ["Marca", (r) => r.marca],
            ["Localização", (r) => r.localizacao],
        ],
    },
    clientes: {
        rotulo: "Clientes",
        rota: "/clientes",
        colunas: [
            ["Empresa", (r) => r.nomeEmpresa],
            ["Contato", (r) => r.nomeContato],
            ["CPF/CNPJ", (r) => r.cpfCnpj],
        ],
    },
    fornecedores: {
        rotulo: "Fornecedores",
        rota: "/fornecedores",
        colunas: [
            ["Empresa", (r) => r.nomeEmpresa],
            ["Razão social", (r) => r.razaoSocial],
            ["CNPJ", (r) => r.cnpj],
        ],
    },
};

const mensagemDeErro = (error, padrao) =>
    error?.response?.data?.mensagem || error?.response?.data?.message || padrao;

const formatarDataHora = (valor) => {
    const m = String(valor ?? "").match(/^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/);
    if (!m) return placeholder;
    return `${m[3]}/${m[2]}/${m[1]}${m[4] ? ` ${m[4]}:${m[5]}` : ""}`;
};

// Em clientes o campo se chama desativadoPor; nos demais, desativadoPorId.
// Se vier como objeto, pega o id dele.
const idDoResponsavel = (registro) => {
    const bruto = registro.desativadoPorId ?? registro.desativadoPor ?? null;
    if (bruto && typeof bruto === "object") return bruto.id ?? null;
    return bruto;
};

function RegistroDelecao({ usuarios = [] }) {
    const { showError, showSuccess } = useFeedback();
    const [aba, setAba] = useState("itens");
    const [registros, setRegistros] = useState([]);
    const [periodoInicio, setPeriodoInicio] = useState(null);
    const [carregando, setCarregando] = useState(false);
    const [erro, setErro] = useState("");
    const [reativandoId, setReativandoId] = useState(null);

    const entidade = ENTIDADES[aba];

    const nomePorId = useMemo(
        () => new Map(usuarios.map((u) => [Number(u.id), u.nome])),
        [usuarios],
    );

    // Início do período vigente (só é usado se o back enviar dataDesativacao)
    useEffect(() => {
        api
            .get("/periodos/ultimo")
            .then((resposta) => {
                const inicio = resposta.data?.dataCriacao;
                setPeriodoInicio(inicio ? String(inicio).slice(0, 19) : null);
            })
            .catch(() => setPeriodoInicio(null));
    }, []);

    const carregar = useCallback(async () => {
        setCarregando(true);
        setErro("");
        try {
            const resposta = await api.get(`${entidade.rota}/administracao`, {
                params: { ativo: "false" },
            });
            setRegistros(Array.isArray(resposta.data) ? resposta.data : []);
        } catch (error) {
            console.error("Erro ao carregar registros de deleção:", error);
            setRegistros([]);
            setErro(mensagemDeErro(error, "Não foi possível carregar os registros."));
        } finally {
            setCarregando(false);
        }
    }, [entidade.rota]);

    useEffect(() => {
        carregar();
    }, [carregar]);

    const temData = registros.some((r) => r.dataDesativacao);

    const visiveis = useMemo(() => {
        if (!periodoInicio || !temData) return registros;
        return registros.filter(
            (r) => !r.dataDesativacao || String(r.dataDesativacao).slice(0, 19) >= periodoInicio,
        );
    }, [registros, periodoInicio, temData]);

    const reativar = async (registro) => {
        if (!window.confirm("Deseja reativar este registro?")) return;

        setReativandoId(registro.id);
        setErro("");
        try {
            await api.patch(`${entidade.rota}/${registro.id}/reativacao`);
            setRegistros((atuais) => atuais.filter((r) => r.id !== registro.id));
            showSuccess("Registro reativado com sucesso.");
        } catch (error) {
            console.error("Erro ao reativar:", error);
            showError(mensagemDeErro(error, "Não foi possível reativar o registro."));
        } finally {
            setReativandoId(null);
        }
    };

    const responsavel = (registro) => {
        const id = idDoResponsavel(registro);
        if (id == null) return placeholder;
        return nomePorId.get(Number(id)) ?? `Usuário #${id}`;
    };

    return (
        <section className={styles.container} aria-label="Registro de deleção">
            <div className={styles.subTabs} role="tablist" aria-label="Entidades">
                {Object.entries(ENTIDADES).map(([chave, { rotulo }]) => (
                    <button
                        type="button"
                        role="tab"
                        key={chave}
                        aria-selected={aba === chave}
                        className={aba === chave ? styles.activeSubTab : ""}
                        onClick={() => setAba(chave)}
                    >
                        {rotulo}
                    </button>
                ))}
            </div>

            {!temData && registros.length > 0 && (
                <p className={styles.aviso}>
                    Exibindo todos os registros atualmente desativados. O filtro por período
                    fica disponível quando o sistema passar a registrar a data da desativação.
                </p>
            )}

            {erro && <p role="alert" className={styles.erro}>{erro}</p>}
            {carregando && <p>Carregando registros...</p>}

            {!carregando && visiveis.length === 0 && !erro && (
                <p className={styles.vazio}>Nenhum registro desativado.</p>
            )}

            {visiveis.length > 0 && (
                <Table
                    columns={[
                        ...entidade.colunas.map(([titulo]) => ({
                            name: titulo,
                            ordena: true,
                            tipo: "string",
                        })),
                        { name: "Desativado por", ordena: true, tipo: "string" },
                        ...(temData
                            ? [{ name: "Data da desativação", ordena: true, tipo: "date" }]
                            : []),
                        { name: "Ação", ordena: false, tipo: "string" },
                    ]}
                    rows={visiveis.map((registro) => ({
                        id: registro.id,
                        cells: [
                            ...entidade.colunas.map(([, ler]) => ler(registro) ?? placeholder),
                            responsavel(registro),
                            ...(temData ? [formatarDataHora(registro.dataDesativacao)] : []),
                            <button
                                type="button"
                                className={styles.reativarButton}
                                disabled={reativandoId === registro.id}
                                onClick={() => reativar(registro)}
                            >
                                {reativandoId === registro.id ? "Reativando..." : "Reativar"}
                            </button>,
                        ],
                    }))}
                    selecionavel={false}
                />
            )}
        </section>
    );
}

export default RegistroDelecao;