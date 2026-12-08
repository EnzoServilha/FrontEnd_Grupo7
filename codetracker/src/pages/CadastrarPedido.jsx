import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { api } from "../provider/api";
import { voltarComFallback } from "../utils/navigation";
import Button from "../components/Button";
import Input from "../components/Input";
import Logo from "../components/Logo";
import { useFeedback } from "../components/FeedbackProvider";
import styles from "./CadastrarPedido.module.css";
import ProgressoCadastro from "../components/ProgressoCadastro";
import { tratarTecladoFormulario } from "../utils/formulario";
import HelpButton from "../helpfeat/HelpButton";

// Aceita array, Page do Spring ({ content }), DTO de cliente ({ conteudo })
// ou corpo vazio (resposta 204, em que data chega como "").
const extrairLista = (dados) =>
  Array.isArray(dados)
    ? dados
    : Array.isArray(dados?.content)
      ? dados.content
      : Array.isArray(dados?.conteudo)
        ? dados.conteudo
        : [];

/* ---------- Máscaras e validações de campos ---------- */

const MAX_DIGITOS_MOEDA = 10; // até R$ 99.999.999,99
const MAX_DIGITOS_QUANTIDADE = 6;
const MAX_DIGITOS_NOTA_FISCAL = 9;
const MAX_OBSERVACOES = 255;

const formatarMoeda = (valor) =>
  new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(Number(valor));

const somenteDigitos = (valor) => String(valor ?? "").replace(/\D/g, "");

// Máscara de moeda digitada da direita para a esquerda: "5" -> "R$ 0,05", "1234" -> "R$ 12,34"
const mascararMoeda = (valor) => {
  const digitos = somenteDigitos(valor).slice(0, MAX_DIGITOS_MOEDA);
  return formatarMoeda(Number(digitos || 0) / 100);
};

// Igual à anterior, mas sem valor padrão: zerar o campo deixa ele vazio (preço unitário)
const mascararMoedaOpcional = (valor) =>
  Number(somenteDigitos(valor) || 0) === 0 ? "" : mascararMoeda(valor);

// "R$ 1.234,56" -> 1234.56
const lerMoeda = (valor) =>
  Number(somenteDigitos(valor).slice(0, MAX_DIGITOS_MOEDA) || 0) / 100;

// Número vindo do back (12.5) -> texto mascarado ("R$ 12,50")
const campoMoeda = (valor) => mascararMoeda(Math.round((Number(valor) || 0) * 100));

const MOEDA_ZERO = formatarMoeda(0);

const mascararQuantidade = (valor) =>
  somenteDigitos(valor).slice(0, MAX_DIGITOS_QUANTIDADE).replace(/^0+(?=\d)/, "");

const mascararNotaFiscal = (valor) => somenteDigitos(valor).slice(0, MAX_DIGITOS_NOTA_FISCAL);

// Data de hoje no fuso do usuário, no formato do <input type="date"> (yyyy-mm-dd)
const dataIsoDeHoje = () => {
  const agora = new Date();
  const mes = String(agora.getMonth() + 1).padStart(2, "0");
  const dia = String(agora.getDate()).padStart(2, "0");
  return `${agora.getFullYear()}-${mes}-${dia}`;
};

const dataIsoValida = (iso) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const [ano, mes, dia] = iso.split("-").map(Number);
  const data = new Date(ano, mes - 1, dia);
  return (
    ano >= 2000 &&
    ano <= 2100 &&
    data.getFullYear() === ano &&
    data.getMonth() === mes - 1 &&
    data.getDate() === dia
  );
};

// A data prevista é opcional, mas se preenchida não pode ser anterior a hoje.
// `dataGravada`: na edição, a data que já estava salva não é revalidada (pedido atrasado continua editável).
const erroDataPrevista = (iso, dataGravada = "") => {
  if (!iso) return "";
  if (!dataIsoValida(iso)) return "Informe uma data válida.";
  if (iso === dataGravada) return "";
  if (iso < dataIsoDeHoje()) return "A data prevista de entrega não pode ser anterior a hoje.";
  return "";
};

// Mensagem pequena em vermelho embaixo de um campo
function MensagemCampo({ children }) {
  if (!children) return null;
  return (
    <small role="alert" style={{ display: "block", marginTop: 4, fontSize: 12, color: "#b91c1c" }}>
      {children}
    </small>
  );
}

const formularioInicial = {
  tipo: "compra",
  dataPrevista: "",
  observacoes: "",
  numeroNotaFiscal: "",
  precoImposto: MOEDA_ZERO, // valor padrão: R$ 0,00
  precoFrete: MOEDA_ZERO, // valor padrão: R$ 0,00
};

// O status não é enviado: o back define PENDENTE ao criar
const configuracaoTipo = {
  compra: { tipoId: 1 },
  cotacao: { tipoId: 4 },
};

const TIPO_ID_POR_NOME = { ENTRADA: 1, SAIDA: 2, COTACAO: 4 };
const ROTULO_TIPO = { ENTRADA: "Compra", SAIDA: "Venda", COTACAO: "Cotação" };

// /itens é paginado: pede uma página grande para o catálogo caber inteiro
const PARAMS_CATALOGO = { page: 0, size: 2000, sort: "codigoInterno,asc" };

const lerNumero = (valor) => {
  if (typeof valor === "number") return valor;

  const texto = String(valor ?? "").trim();

  if (!texto) return 0;

  const normalizado = texto.includes(",")
    ? texto.replace(/\./g, "").replace(",", ".")
    : texto;

  return Number(normalizado);
};

const nomeCliente = (cliente) =>
  cliente?.nomeEmpresa ?? cliente?.nome ?? cliente?.nomeContato ?? "";

const nomeFornecedor = (fornecedor) =>
  fornecedor?.nomeEmpresa ?? fornecedor?.razaoSocial ?? fornecedor?.nomeContato ?? "";

// Objeto do back -> { id, nome, contato } usado na busca de cliente/fornecedor
const contatoCliente = (cliente) =>
  cliente?.id != null
    ? { id: cliente.id, nome: nomeCliente(cliente), contato: cliente.nomeContato ?? "" }
    : null;

const contatoFornecedor = (fornecedor) =>
  fornecedor?.id != null
    ? { id: fornecedor.id, nome: nomeFornecedor(fornecedor), contato: fornecedor.nomeContato ?? "" }
    : null;

// ItensNaMovimentacaoResponseDto[] -> linhas da tabela do pedido
const itensDaMovimentacao = (lista) =>
  extrairLista(lista).map((i) => ({
    id: i.id, // id da linha em itens_na_movimentacao
    itemId: i.item.id,
    codigo: i.item.codigoInterno,
    quantidade: i.qtd,
    precoUnitario: i.precoUnitario,
    marca: i.item.marca ?? "---",
    novo: false,
  }));

// Venda pré-preenchida com os dados da cotação (o cliente vem da própria cotação)
const formularioDaCotacao = (cotacao) => ({
  tipo: "venda",
  dataPrevista: cotacao.dataEntregaPrevista ?? "",
  observacoes: cotacao.observacoes ?? "",
  numeroNotaFiscal: "",
  precoImposto: campoMoeda(cotacao.totalGastoImpostos),
  precoFrete: campoMoeda(cotacao.precoFrete),
});

// Formulário preenchido com o pedido que está sendo editado
const formularioDoPedido = (movimentacao) => ({
  tipo: movimentacao.tipo?.nome === "SAIDA" ? "venda" : "compra",
  dataPrevista: movimentacao.dataEntregaPrevista ?? "",
  observacoes: movimentacao.observacoes ?? "",
  numeroNotaFiscal: movimentacao.numeroNotaFiscal ?? "",
  precoImposto: campoMoeda(movimentacao.totalGastoImpostos),
  precoFrete: campoMoeda(movimentacao.precoFrete),
});

/**
 * Executa os passos em sequência. Se algum falhar, desfaz os que já deram certo,
 * na ordem inversa, para que ou todas as chamadas valham ou nenhuma.
 * Cada passo: { executar(): Promise, desfazer?(resultado): Promise }
 *
 * O erro relançado recebe `desfeitoCompletamente` (true/false).
 */
async function executarAtomico(passos) {
  const desfazer = [];
  let passoAtual = null;

  try {
    for (const passo of passos) {
      passoAtual = passo;
      const resultado = await passo.executar();
      if (passo.desfazer) desfazer.push(() => passo.desfazer(resultado));
    }
  } catch (erro) {
    erro.etapa = passoAtual?.nome;
    let desfeitoCompletamente = true;

    for (const compensar of desfazer.reverse()) {
      try {
        await compensar();
      } catch (erroAoDesfazer) {
        console.error("Falha ao desfazer uma etapa:", erroAoDesfazer);
        desfeitoCompletamente = false;
      }
    }

    erro.desfeitoCompletamente = desfeitoCompletamente;
    throw erro;
  }
}

// O back responde { timestamp, status, erro, mensagem }. Também aceita os formatos
// padrão do Spring ({ message, detail }) e corpo em texto puro.
const textoDoBack = (error) => {
  const dados = error?.response?.data;
  if (typeof dados === "string") return dados.trim();
  return String(dados?.mensagem ?? dados?.message ?? dados?.detail ?? "").trim();
};

// Mensagem para o usuário: a do back quando existe; senão uma explicação pelo tipo de falha.
const mensagemPorStatus = (error, padrao) => {
  if (!error?.response) {
    // Erro de rede (a requisição saiu, mas nada voltou) x erro do próprio front
    return error?.request
      ? "Sem resposta do servidor. Verifique sua conexão e tente novamente."
      : (padrao ?? error?.message ?? "");
  }

  const doBack = textoDoBack(error);
  if (doBack) return doBack;

  const status = error.response.status;
  if (status === 401) return "Sua sessão expirou. Entre novamente para continuar.";
  if (status === 403) return "Você não tem permissão para realizar esta ação.";
  if (status === 404) return "O registro não foi encontrado. Atualize a página e tente de novo.";
  if (status >= 500) return "O servidor encontrou um erro. Tente novamente em instantes.";

  return padrao;
};

const mensagemDeErro = (error) => {
  const motivoBack = mensagemPorStatus(error, null);
  const detalhe = [error.etapa, error.response?.status ? `HTTP ${error.response.status}` : null]
    .filter(Boolean)
    .join(", ");
  const motivo = `${motivoBack ?? "Não foi possível salvar o pedido."}${detalhe ? ` (${detalhe})` : ""}`;

  if (error.desfeitoCompletamente === false) {
    return `${motivo} A reversão automática ficou incompleta: recarregue a página e confira o pedido antes de tentar de novo.`;
  }
  if (error.pedidoCancelado) {
    return `${motivo} Nenhuma peça foi salva e o pedido criado foi cancelado automaticamente.`;
  }
  if (error.desfeitoCompletamente === true) {
    return `${motivo} Nenhuma alteração foi salva.`;
  }
  return motivo;
};

const MSG_COTACAO_NAO_PENDENTE =
  "Esta cotação não está mais pendente (já foi concluída ou cancelada) e não pode gerar uma nova venda.";
const MSG_PERIODO_FECHADO =
  "O período de estoque atual está fechado. Abra um período e atualize a página para gerar a venda.";

/**
 * Traduz o 409 (regra de negócio recusada) do fechamento da cotação em uma orientação
 * para o usuário.
 *
 * Devolve { texto, etapa, bloqueia }:
 *  - texto:    mensagem para mostrar na tela
 *  - etapa:    etapa em que o usuário deve ficar para corrigir (null = não muda)
 *  - bloqueia: true quando a venda não tem como seguir nesta tela (só resta voltar)
 */
function interpretarConflitoVenda(mensagemBack, itens) {
  const original = String(mensagemBack ?? "").trim();
  const minusculo = original.toLowerCase();

  // "Estoque insuficiente para o item 12. Quantidade solicitada: 5. Quantidade disponível: 2"
  const estoque = original.match(
    /item (\d+)\.\s*Quantidade solicitada:\s*(\d+)\.\s*Quantidade dispon[ií]vel:\s*(\d+)/i,
  );
  if (estoque) {
    const [, itemId, solicitada, disponivel] = estoque;
    const codigo = itens.find((item) => String(item.itemId) === itemId)?.codigo ?? `#${itemId}`;
    const semEstoque = Number(disponivel) === 0;
    return {
      texto: semEstoque
        ? `A peça ${codigo} está sem estoque disponível (foram pedidas ${solicitada}). Remova a peça da venda ou registre uma entrada dela antes de continuar.`
        : `Estoque insuficiente para a peça ${codigo}: foram pedidas ${solicitada} e há apenas ${disponivel} disponível(is). Reduza a quantidade ou remova a peça para continuar.`,
      etapa: 2,
      bloqueia: false,
      estoque: { itemId: Number(itemId), disponivel: Number(disponivel) },
    };
  }

  if (minusculo.includes("cotações pendentes") || minusculo.includes("não é uma cotação")) {
    return { texto: MSG_COTACAO_NAO_PENDENTE, etapa: null, bloqueia: true };
  }

  if (minusculo.includes("períodos abertos")) {
    return { texto: MSG_PERIODO_FECHADO, etapa: null, bloqueia: true };
  }

  if (minusculo.includes("não possui itens")) {
    return {
      texto: "A cotação não tem peças cadastradas, então não é possível gerar a venda.",
      etapa: null,
      bloqueia: true,
    };
  }

  // Item fora da cotação, quantidade acima da cotada, item repetido, quantidade ou preço inválidos
  if (
    minusculo.includes("não presente na cotação") ||
    minusculo.includes("superar a quantidade cotada") ||
    minusculo.includes("mais de uma vez") ||
    minusculo.includes("maior que zero") ||
    minusculo.includes("preço unitário")
  ) {
    return {
      texto: `${original.replace(/\.$/, "")}. Confira as peças da venda e tente de novo.`,
      etapa: 2,
      bloqueia: false,
    };
  }

  return {
    texto: original || "Não foi possível gerar a venda por um conflito com o estado atual da cotação.",
    etapa: null,
    bloqueia: false,
  };
}

/**
 * Barra de pesquisa para escolher um cliente ou um fornecedor.
 * A lista vem do back conforme o usuário digita (nome da empresa ou do contato).
 * Só vale o contato escolhido na lista: ao digitar de novo, a escolha anterior é desfeita.
 *
 * tipo:         "cliente" | "fornecedor"
 * selecionado:  { id, nome, contato } | null
 * onSelecionar: (contato | null) => void
 */
function BuscaContato({
  id, rotulo, tipo, selecionado, onSelecionar, placeholder, erro = "", onLimparErro,
}) {
  const [busca, setBusca] = useState(selecionado?.nome ?? "");
  const [sugestoes, setSugestoes] = useState([]);
  const [aberto, setAberto] = useState(false);
  const [falhou, setFalhou] = useState(false);

  useEffect(() => {
    if (selecionado || !aberto) return undefined;

    const termo = busca.trim();
    let cancelado = false;

    const buscar = async () => {
      const url = tipo === "cliente" ? "/clientes/buscar" : "/fornecedores/buscar";
      const normalizar = tipo === "cliente" ? contatoCliente : contatoFornecedor;

      // Sem texto lista todos; com texto procura pela empresa e pelo contato
      const consultas = termo ? [{ nomeEmpresa: termo }, { nomeContato: termo }] : [{}];

      const respostas = await Promise.all(
        consultas.map((params) =>
          api
            .get(url, { params })
            .then((resposta) => extrairLista(resposta.data))
            .catch((error) => {
              console.error(`Erro ao buscar em ${url}:`, error);
              return null;
            }),
        ),
      );

      if (cancelado) return;

      if (respostas.every((resposta) => resposta === null)) {
        setFalhou(true);
        setSugestoes([]);
        return;
      }

      setFalhou(false);

      // O mesmo contato pode vir nas duas buscas: deduplica pelo id
      const unicos = new Map();
      respostas
        .filter(Boolean)
        .flat()
        .filter((item) => item?.ativo !== false)
        .map(normalizar)
        .filter(Boolean)
        .forEach((contato) => unicos.set(contato.id, contato));

      setSugestoes([...unicos.values()].slice(0, 8));
    };

    const timer = setTimeout(buscar, 250);

    return () => {
      cancelado = true;
      clearTimeout(timer);
    };
  }, [busca, selecionado, aberto, tipo]);

  const escolher = (contato) => {
    onSelecionar(contato);
    setBusca(contato.nome);
    setAberto(false);
    setSugestoes([]);
  };

  return (
    <label className={styles.selectField} htmlFor={id}>
      <span>{rotulo}</span>
      <div className={styles.contatoBusca}>
        <input
          id={id}
          type="text"
          className={styles.contatoInput}
          aria-invalid={erro ? true : undefined}
          aria-describedby={erro ? `${id}-erro` : undefined}
          autoComplete="off"
          value={selecionado?.nome ?? busca}
          placeholder={placeholder}
          onChange={(event) => {
            const valor = event.target.value;

            setBusca(valor);
            setSugestoes([]);
            setFalhou(false);
            onSelecionar(null);
            setAberto(true);

            if (!valor.trim()) {
              onLimparErro?.();
            }
          }}
          onFocus={() => setAberto(true)}
          onBlur={() => {
            setAberto(false);
            setSugestoes([]);
          }}
          onKeyDown={(event) => {
            if (
              event.key !== "Enter" ||
              event.nativeEvent.isComposing ||
              event.ctrlKey
            ) {
              return;
            }
            event.preventDefault();
            event.stopPropagation();
          }}
        />

        {aberto && !selecionado && (
          <div
            className={styles.contatoLista}
            role="listbox"
            aria-label={tipo === "cliente" ? "Clientes encontrados" : "Fornecedores encontrados"}
            // Mantém o foco no campo para o clique na opção não ser perdido pelo onBlur
            onMouseDown={(event) => event.preventDefault()}
          >
            {falhou ? (
              <p className={styles.contatoVazio}>Não foi possível buscar. Tente novamente.</p>
            ) : sugestoes.length === 0 ? (
              <p className={styles.contatoVazio}>Nenhum resultado encontrado.</p>
            ) : (
              sugestoes.map((contato) => (
                <button
                  key={contato.id}
                  type="button"
                  className={styles.contatoOpcao}
                  onClick={() => escolher(contato)}
                >
                  <strong>{contato.nome}</strong>
                  {contato.contato && <small>{contato.contato}</small>}
                </button>
              ))
            )}
          </div>
        )}
      </div>
      {erro && (
        <small
          id={`${id}-erro`}
          className={styles.fieldError}
        >
          {erro}
        </small>
      )}
    </label>
  );
}

function validarCamposItem(pesquisa, quantidade, precoUnitario) {
  const erros = {};

  const termo = String(pesquisa ?? "").trim();
  const qtdTexto = String(quantidade ?? "").trim();
  const precoTexto = String(precoUnitario ?? "").trim();

  if (!termo) {
    erros.peca = "Informe a peça que deseja adicionar.";
  }

  const qtd = Number(qtdTexto);

  if (
    !/^\d+$/.test(qtdTexto) ||
    !Number.isSafeInteger(qtd) ||
    qtd <= 0
  ) {
    erros.quantidade = "Informe uma quantidade inteira maior que zero.";
  }

  const preco = lerMoeda(precoTexto);

  if (
    !precoTexto ||
    !Number.isFinite(preco) ||
    preco <= 0
  ) {
    erros.precoUnitario =
      "Informe um preço maior que zero, com até duas casas decimais.";
  }

  return erros;
}

function CadastrarPedido() {
  const navigate = useNavigate();
  const { state } = useLocation();
  const { showError, showSuccess } = useFeedback();

  // Modos da página:
  // - cadastro: sem state
  // - venda:    state.cotacaoId (conclusão de uma cotação)
  // - edição:   state.pedidoId  (edição de um pedido pendente que não seja cotação)
  const cotacaoId = state?.cotacaoId ?? null;
  const pedidoId = state?.pedidoId ?? null;
  const modoVenda = cotacaoId !== null;
  const modoEdicao = !modoVenda && pedidoId !== null;
  const origemId = modoVenda ? cotacaoId : pedidoId;

  const [etapa, setEtapa] = useState(1);
  const [formulario, setFormulario] = useState(formularioInicial);
  const [clienteSelecionado, setClienteSelecionado] = useState(null);
  const [fornecedorSelecionado, setFornecedorSelecionado] = useState(null);
  const [pesquisaPeca, setPesquisaPeca] = useState("");
  const [precoUnitario, setPrecoUnitario] = useState("");
  const [quantidade, setQuantidade] = useState("");
  const [itensPedido, setItensPedido] = useState([]);
  const [itensOriginais, setItensOriginais] = useState([]); // edição e venda: linhas que vieram da origem
  const [itensDisponiveis, setItensDisponiveis] = useState([]);
  const [periodoAtual, setPeriodoAtual] = useState(null);
  const [movimentacaoOrigem, setMovimentacaoOrigem] = useState(null); // cotação (venda) ou pedido (edição)
  const [bloqueado, setBloqueado] = useState(false);
  const [carregandoItens, setCarregandoItens] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [errosFormulario, setErrosFormulario] = useState({});
  const [focoErro, setFocoErro] = useState(null);
  const [errosItem, setErrosItem] = useState({});
  const [erro, setErro] = useState("");
  // Peça que o back recusou por falta de estoque: { itemId, disponivel } | null
  const [conflitoEstoque, setConflitoEstoque] = useState(null);

  // Tipo efetivo do pedido: define quais campos aparecem e quais são obrigatórios
  const tipoPedido = modoVenda
    ? "SAIDA"
    : modoEdicao
      ? movimentacaoOrigem?.tipo?.nome
      : formulario.tipo === "cotacao"
        ? "COTACAO"
        : "ENTRADA";

  const rotuloTipo = ROTULO_TIPO[tipoPedido] ?? "---";
  const exigeCliente = tipoPedido === "COTACAO"; // só na criação da cotação
  const exigeFornecedor = tipoPedido === "ENTRADA"; // compra (cadastro ou edição)
  const mostraCliente = tipoPedido === "COTACAO" || tipoPedido === "SAIDA";
  const mostraFornecedor = tipoPedido === "ENTRADA";

  useEffect(() => {
    if (!focoErro) return;

    document.getElementById(focoErro.id)?.focus();
  }, [focoErro, etapa]);

  useEffect(() => {
    const carregarDados = async () => {
      try {
        setCarregandoItens(true);

        const temOrigem = origemId !== null;

        const [
          respostaPeriodo,
          respostaItens,
          respostaMovimentacao,
          respostaItensMovimentacao,
        ] = await Promise.all([
          api.get("/periodos/ultimo"),
          // Na venda não se adiciona peça nova: o catálogo não é necessário
          modoVenda ? Promise.resolve(null) : api.get("/itens", { params: PARAMS_CATALOGO }),
          temOrigem ? api.get(`/movimentacoes/${origemId}`) : Promise.resolve(null),
          temOrigem
            ? api.get(`/itensNaMovimentacao/movimentacao/${origemId}`)
            : Promise.resolve(null),
        ]);

        // /itens devolve uma Page ({ content }) ou 204 sem corpo: extrairLista cobre os dois
        const itens = extrairLista(respostaItens?.data).filter((item) => item.ativo !== false);

        setPeriodoAtual(respostaPeriodo.data ?? null);

        if (!respostaMovimentacao) {
          setItensDisponiveis(itens);
          return;
        }

        const movimentacao = respostaMovimentacao.data;
        const itensDaOrigem = itensDaMovimentacao(respostaItensMovimentacao?.data);

        setMovimentacaoOrigem(movimentacao);

        if (modoVenda) {
          setFormulario(formularioDaCotacao(movimentacao));
          setItensPedido(itensDaOrigem);
          // Guarda as linhas da cotação: a quantidade de cada peça é o teto da venda
          setItensOriginais(itensDaOrigem);
          setItensDisponiveis([]);

          // Evita o 409 no envio: cotação que não está pendente ou período fechado
          // não geram venda, então a tela já abre bloqueada com o motivo.
          if (movimentacao.tipo?.nome !== "COTACAO" || movimentacao.status?.nome !== "PENDENTE") {
            setBloqueado(true);
            setErro(MSG_COTACAO_NAO_PENDENTE);
          } else if (respostaPeriodo.data?.fechado === true) {
            setBloqueado(true);
            setErro(MSG_PERIODO_FECHADO);
          }
          return;
        }

        // Edição: só pedidos pendentes e que não sejam cotação (cotações são imutáveis)
        if (movimentacao.status?.nome !== "PENDENTE" || movimentacao.tipo?.nome === "COTACAO") {
          setBloqueado(true);
          setErro("Somente pedidos pendentes, que não sejam cotações, podem ser editados.");
        }

        setFormulario(formularioDoPedido(movimentacao));
        setClienteSelecionado(contatoCliente(movimentacao.cliente));
        setFornecedorSelecionado(contatoFornecedor(movimentacao.fornecedor));
        setItensPedido(itensDaOrigem);
        setItensOriginais(itensDaOrigem);
        setItensDisponiveis(itens);
      } catch (error) {
        console.error("Erro ao carregar dados do pedido:", error);
        setItensDisponiveis([]);
        if (origemId !== null) {
          setBloqueado(true);
          const base = modoVenda
            ? "Não foi possível carregar a cotação para gerar a venda."
            : "Não foi possível carregar o pedido para edição.";
          const motivo = mensagemPorStatus(error, "");
          setErro(motivo ? `${base} ${motivo}` : base);
        }
      } finally {
        setCarregandoItens(false);
      }
    };

    carregarDados();
  }, [origemId, modoVenda]);

  const itensFiltrados = useMemo(() => {
    const termo = pesquisaPeca.trim().toLowerCase();

    if (!termo) {
      return itensDisponiveis.slice(0, 5);
    }

    return itensDisponiveis.filter((item) => {
      const codigo = String(item?.codigoInterno ?? "").toLowerCase();
      const marca = String(item?.marca ?? "").toLowerCase();
      return codigo.includes(termo) || marca.includes(termo);
    }).slice(0, 5);
  }, [itensDisponiveis, pesquisaPeca]);

  // Limpa o aviso de erro quando o usuário volta a editar (menos quando a tela está bloqueada)
  const limparErro = () => {
    if (!bloqueado) setErro("");
  };

  // `mascara` (opcional) transforma o texto digitado antes de guardá-lo
  const atualizarCampo = (campo, mascara) => (event) => {
    const valor = mascara ? mascara(event.target.value) : event.target.value;
    limparErro();
    limparErroCampo(campo);
    setFormulario((dadosAtuais) => ({
      ...dadosAtuais,
      [campo]: valor,
    }));
  };

  const limparErroCampo = (campo) => {
    setErrosFormulario((atuais) => {
      if (!atuais[campo]) return atuais;
      const proximos = { ...atuais };
      delete proximos[campo];
      return proximos;
    });
  };

  const selecionarCliente = (contato) => {
    setClienteSelecionado(contato);
    if (contato) limparErroCampo("cliente");
  };

  const selecionarFornecedor = (contato) => {
    setFornecedorSelecionado(contato);
    if (contato) limparErroCampo("fornecedor");
  };

  const limparErroItemCampo = (campo) => {
    setErrosItem((atuais) => {
      if (!atuais[campo]) return atuais;
      const proximos = { ...atuais };
      delete proximos[campo];
      return proximos;
    });
  };

  // Erros mostrados embaixo dos campos, enquanto o usuário preenche
  const errosCampos = useMemo(
    () => ({
      dataPrevista: erroDataPrevista(
        formulario.dataPrevista,
        modoEdicao ? (movimentacaoOrigem?.dataEntregaPrevista ?? "") : "",
      ),
      observacoes:
        String(formulario.observacoes ?? "").length > MAX_OBSERVACOES
          ? `As observações podem ter no máximo ${MAX_OBSERVACOES} caracteres.`
          : "",
    }),
    [formulario.dataPrevista, formulario.observacoes, modoEdicao, movimentacaoOrigem],
  );

  // Venda: quantidade que veio da cotação (teto para cada peça)
  const quantidadeCotada = (itemId) =>
    Number(itensOriginais.find((original) => original.itemId === itemId)?.quantidade ?? 0);

  // Venda: altera só a quantidade da peça (a validação completa roda no envio)
  const alterarQuantidade = (itemId, valor) => {
    if (conflitoEstoque?.itemId === itemId) setConflitoEstoque(null);
    setItensPedido((itensAtuais) =>
      itensAtuais.map((item) =>
        item.itemId === itemId ? { ...item, quantidade: valor } : item,
      ),
    );
  };

  // Venda: altera o preço unitário da peça (a validação completa roda no envio)
  const alterarPreco = (itemId, valor) => {
    setItensPedido((itensAtuais) =>
      itensAtuais.map((item) =>
        item.itemId === itemId ? { ...item, precoUnitario: valor } : item,
      ),
    );
  };

  const adicionarItem = () => {
    // Na venda não se adiciona peça: só altera a quantidade ou remove
    if (modoVenda) return;

    const termo = pesquisaPeca.trim();
    const qtd = Number(quantidade);
    const preco = lerMoeda(precoUnitario);
    const erros = validarCamposItem(termo, quantidade, precoUnitario);
    setErrosItem(erros);
    setErro("");

    if (Object.keys(erros).length > 0) {
      const primeiroCampo = Object.keys(erros)[0];
      const ids = {
        peca: "pesquisa-peca-pedido",
        precoUnitario: "preco-unitario",
        quantidade: "quantidade-item",
      };
      setFocoErro({ id: ids[primeiroCampo] });
      return;
    }

    const termoMinusculo = termo.toLowerCase();

    // Primeiro o código exato (ou ID); se não houver, aceita um único resultado parcial
    let itemSelecionado = itensDisponiveis.find((item) => {
      const codigo = String(item?.codigoInterno ?? "").trim().toLowerCase();
      return codigo === termoMinusculo || String(item?.id) === termo;
    });

    if (!itemSelecionado) {
      const parciais = itensDisponiveis.filter((item) =>
        String(item?.codigoInterno ?? "").toLowerCase().includes(termoMinusculo),
      );
      if (parciais.length === 1) itemSelecionado = parciais[0];
    }

    if (!itemSelecionado) {
      setErrosItem((atuais) => ({
        ...atuais,
        peca: "Peça não encontrada. Confira o código informado.",
      }));
      setFocoErro({ id: "pesquisa-peca-pedido" });
      return;
    }

    setItensPedido((itensAtuais) => {
      const existente = itensAtuais.find((item) => item.itemId === itemSelecionado.id);

      if (existente) {
        return itensAtuais.map((item) =>
          item.itemId === itemSelecionado.id
            ? { ...item, quantidade: qtd, precoUnitario: preco }
            : item,
        );
      }

      // Peça que já estava no pedido, foi removida e voltou: reaproveita a linha original
      // (evita tentar criar de novo uma linha que o back ainda tem)
      const original = itensOriginais.find((o) => o.itemId === itemSelecionado.id);
      if (original) {
        return [...itensAtuais, { ...original, quantidade: qtd, precoUnitario: preco }];
      }

      return [
        ...itensAtuais,
        {
          id: `novo-${Date.now()}`,
          itemId: itemSelecionado.id,
          codigo: itemSelecionado.codigoInterno,
          quantidade: qtd,
          precoUnitario: preco,
          marca: itemSelecionado.marca ?? "---",
          novo: true,
        },
      ];
    });

    setErro("");
    setPesquisaPeca("");
    setQuantidade("");
    setPrecoUnitario("");
    setErrosItem({});
  };

  const removerItem = (itemId) => {
    if (conflitoEstoque?.itemId === itemId) {
      setConflitoEstoque(null);
      setErro("");
    }
    setItensPedido((itensAtuais) =>
      itensAtuais.filter((item) => item.itemId !== itemId),
    );
  };

  const corpoItem = (movimentacaoId, item) => ({
    movimentacaoEstoqueId: movimentacaoId,
    itemId: item.itemId,
    qtd: Number(item.quantidade),
    precoUnitario: Number(item.precoUnitario),
  });

  const montarCorpoMovimentacao = (periodoId, tipoId) => ({
    totalGastoImpostos: lerMoeda(formulario.precoImposto),
    precoFrete: lerMoeda(formulario.precoFrete),
    dataEntregaPrevista: formulario.dataPrevista || null,
    // Pedido novo: o back preenche a entrega ao concluir. Edição: mantém o que já existe.
    dataEntrega: modoEdicao ? (movimentacaoOrigem?.dataEntrega ?? null) : null,
    observacoes: formulario.observacoes?.trim() || null,
    tipoId,
    // null = o back mantém o que já está gravado (saída herda o cliente da cotação)
    clienteId: exigeCliente ? (clienteSelecionado?.id ?? null) : null,
    fornecedorId: exigeFornecedor ? (fornecedorSelecionado?.id ?? null) : null,
    movimentacaoOriginalId: null,
    numeroNotaFiscal: formulario.numeroNotaFiscal?.trim() || null,
    periodoId,
  });

  const validarFormulario = (
    dados = formulario,
    cliente = clienteSelecionado,
    fornecedor = fornecedorSelecionado,
  ) => {
    const erros = {};

    if (exigeCliente && !cliente?.id) {
      erros.cliente =
        "Selecione o cliente na lista de resultados da busca.";
    }
    if (exigeFornecedor && !fornecedor?.id) {
      erros.fornecedor =
        "Selecione o fornecedor na lista de resultados da busca.";
    }

    const imposto = lerMoeda(dados.precoImposto);
    const frete = lerMoeda(dados.precoFrete);
    if (!Number.isFinite(imposto) || imposto < 0 || !Number.isFinite(frete) || frete < 0) {
      erros.precoImposto = "Informe um valor válido, maior ou igual a zero.";
      erros.precoFrete = "Informe um valor válido, maior ou igual a zero.";
    }

    if (errosCampos.dataPrevista) {
      erros.dataPrevista = errosCampos.dataPrevista;
    }
    if (errosCampos.observacoes) {
      erros.observacoes = errosCampos.observacoes;
    }

    return erros;
  };

  // Venda: erro da quantidade de uma peça (vazio = válida). Vale de 1 até a quantidade cotada.
  const erroQuantidadeVenda = (item) => {
    const cotada = quantidadeCotada(item.itemId);
    const qtd = Number(item.quantidade);

    if (cotada === 0) return "Peça fora da cotação";
    if (String(item.quantidade ?? "") === "" || !Number.isInteger(qtd) || qtd <= 0) {
      return "Informe a quantidade";
    }
    if (qtd > cotada) return `Máximo de ${cotada} (quantidade cotada)`;
    return "";
  };

  // Venda: erro do preço unitário de uma peça (vazio = válido)
  const erroPrecoVenda = (item) =>
    lerNumero(item.precoUnitario) > 0 ? "" : "Informe um preço maior que zero";

  // Venda: cada peça precisa ser da cotação, com quantidade inteira entre 1 e a quantidade cotada
  // e preço unitário maior que zero
  const validarItensDaVenda = () => {
    const quantidadeInvalida = itensPedido.find((item) => erroQuantidadeVenda(item));
    if (quantidadeInvalida) {
      return `Peça ${quantidadeInvalida.codigo}: ${erroQuantidadeVenda(quantidadeInvalida)}.`;
    }

    const precoInvalido = itensPedido.find((item) => erroPrecoVenda(item));
    if (precoInvalido) {
      return `Peça ${precoInvalido.codigo}: ${erroPrecoVenda(precoInvalido)}.`;
    }

    return "";
  };

  // Etapa 1 -> 2: só avança com os dados gerais válidos
  const avancarParaPecas = () => {
    const erros = validarFormulario();
    setErrosFormulario(erros);

    if (Object.keys(erros).length > 0) {
      const ids = {
        cliente: "cliente-pedido",
        fornecedor: "fornecedor-pedido",
        precoImposto: "preco-imposto",
        precoFrete: "preco-frete",
        dataPrevista: "data-prevista",
        observacoes: "observacoes-pedido",
      };
      setFocoErro({ id: ids[Object.keys(erros)[0]] });
      return;
    }

    limparErro();
    setEtapa(2);
  };

  // Cadastro: cria o pedido e depois os itens. Se algo falhar, desfaz tudo
  // (apaga os itens criados e cancela o pedido, que a API não permite apagar).
  const criarPedido = async (periodoId) => {
    const tipoSelecionado = configuracaoTipo[formulario.tipo] ?? configuracaoTipo.compra;
    // Nunca cria o pedido (nem a cotação) sem peças
    if (itensPedido.length === 0) {
      throw new Error("Adicione pelo menos uma peça ao pedido antes de cadastrar.");
    }

    const ehCotacao = formulario.tipo === "cotacao";
    let movimentacaoId = null;

    try {
      await executarAtomico([
        {
          executar: async () => {
            const resposta = await api.post(
              "/movimentacoes",
              montarCorpoMovimentacao(periodoId, tipoSelecionado.tipoId),
            );
            movimentacaoId = resposta.data?.id;
            if (!movimentacaoId) {
              throw new Error("Movimentação criada sem identificador válido");
            }
          },
          desfazer: () =>
            api.patch("/movimentacoes/status", { ids: [movimentacaoId], acao: "CANCELAR" }),
        },
        ...itensPedido.map((item) => ({
          executar: () => api.post("/itensNaMovimentacao", corpoItem(movimentacaoId, item)),
          // Itens de cotação não podem ser apagados (cotação é imutável):
          // o cancelamento do pedido já desfaz o cadastro.
          desfazer: ehCotacao
            ? undefined
            : (resposta) => api.delete(`/itensNaMovimentacao/${resposta.data.id}`),
        })),
      ]);
    } catch (error) {
      if (movimentacaoId && error.desfeitoCompletamente) error.pedidoCancelado = true;
      throw error;
    }
  };

  // Edição: itens (novos, alterados, removidos) e, por último, o pedido.
  // O PUT do pedido vai por último porque o back não permite desfazê-lo
  // (valores nulos são ignorados); assim, se ele falhar, os itens voltam ao que eram.
  const salvarEdicao = async (periodoId) => {
    const idsAtuais = new Set(
      itensPedido.filter((item) => !item.novo).map((item) => item.id),
    );

    const novos = itensPedido.filter((item) => item.novo);
    const removidos = itensOriginais.filter((original) => !idsAtuais.has(original.id));
    const alterados = itensPedido
      .filter((item) => !item.novo)
      .map((item) => ({ item, original: itensOriginais.find((o) => o.id === item.id) }))
      .filter(
        ({ item, original }) =>
          original &&
          (Number(original.quantidade) !== Number(item.quantidade) ||
            Number(original.precoUnitario) !== Number(item.precoUnitario)),
      );

    const passos = [];

    novos.forEach((item) =>
      passos.push({
        nome: `adicionar peça ${item.codigo}`,
        executar: () => api.post("/itensNaMovimentacao", corpoItem(pedidoId, item)),
        desfazer: (resposta) => api.delete(`/itensNaMovimentacao/${resposta.data.id}`),
      }),
    );

    alterados.forEach(({ item, original }) =>
      passos.push({
        nome: `alterar peça ${item.codigo}`,
        executar: () => api.put(`/itensNaMovimentacao/${item.id}`, corpoItem(pedidoId, item)),
        desfazer: () =>
          api.put(`/itensNaMovimentacao/${item.id}`, corpoItem(pedidoId, original)),
      }),
    );

    removidos.forEach((item) =>
      passos.push({
        nome: `remover peça ${item.codigo}`,
        executar: () => api.delete(`/itensNaMovimentacao/${item.id}`),
        desfazer: () => api.post("/itensNaMovimentacao", corpoItem(pedidoId, item)),
      }),
    );

    passos.push({
      nome: "atualizar dados do pedido",
      executar: () =>
        api.put(
          `/movimentacoes/${pedidoId}`,
          montarCorpoMovimentacao(
            periodoId,
            TIPO_ID_POR_NOME[movimentacaoOrigem?.tipo?.nome] ?? null,
          ),
        ),
    });

    await executarAtomico(passos);
  };

  const cadastrarPedido = async (event) => {
    event.preventDefault();

    if (bloqueado || salvando) return;

    // Enter em um campo da etapa 1 dispara o envio do formulário: aqui só avança para as peças
    if (etapa === 1) {
      avancarParaPecas();
      return;
    }

    // Na edição o período é o do próprio pedido; nos demais, o período aberto
    const periodoId = modoEdicao
      ? (movimentacaoOrigem?.periodo?.id ?? periodoAtual?.id)
      : periodoAtual?.id;

    if (!periodoId) {
      setErro("Não foi possível localizar o período aberto do estoque.");
      return;
    }

    setErro("");

    const encontrados = validarFormulario();
    setErrosFormulario(encontrados);

    if (Object.keys(encontrados).length > 0) {
      const campos = [
        ["cliente", "cliente-pedido"],
        ["fornecedor", "fornecedor-pedido"],
        ["precoImposto", "preco-imposto"],
        ["precoFrete", "preco-frete"],
      ];

      const primeiro = campos.find(
        ([campo]) => encontrados[campo],
      );

      setEtapa(1);

      if (primeiro) {
        setFocoErro({ id: primeiro[1] });
      }

      return;
    }

    if (itensPedido.length === 0) {
      setErro(
        modoVenda
          ? "A venda precisa ter pelo menos uma peça."
          : "Adicione pelo menos uma peça ao pedido antes de cadastrar.",
      );
      setEtapa(2);
      setFocoErro({ id: "pesquisa-peca-pedido" });
      return;
    }

    if (modoVenda) {
      const erroItens = validarItensDaVenda();
      if (erroItens) {
        setErro(erroItens);
        return;
      }
    }

    try {
      setSalvando(true);
      setErro("");
      setConflitoEstoque(null);

      if (modoEdicao) {
        await salvarEdicao(periodoId);
      } else if (modoVenda) {
        // Uma única chamada transacional no back: cria a saída PENDENTE, salva os itens
        // e define o status final da cotação (parcial ou completa).
        // Só vão peças da cotação, com quantidade menor ou igual à cotada
        // e o preço unitário (que pode ter sido alterado nesta tela).
        await api.post(`/movimentacoes/cotacoes/${cotacaoId}/fechamento`, {
          periodoId,
          totalGastoImpostos: lerMoeda(formulario.precoImposto),
          precoFrete: lerMoeda(formulario.precoFrete),
          dataEntregaPrevista: formulario.dataPrevista || null,
          observacoes: formulario.observacoes?.trim() || null,
          numeroNotaFiscal: formulario.numeroNotaFiscal?.trim() || null,
          itens: itensPedido.map((item) => ({
            itemId: item.itemId,
            qtd: Number(item.quantidade),
            precoUnitario: lerNumero(item.precoUnitario),
          })),
        });
      } else {
        await criarPedido(periodoId);
      }

      showSuccess(
        modoVenda
          ? "Venda gerada com sucesso."
          : `Pedido ${modoEdicao ? "atualizado" : "cadastrado"} com sucesso.`,
      );
      voltarComFallback(navigate, "/pedidos");
    } catch (error) {
      console.error("Erro ao salvar pedido:", error);

      // 409 ao gerar a venda: o back recusou por regra de negócio. Explica o motivo,
      // leva o usuário à etapa certa e mantém tudo o que ele já preencheu.
      if (modoVenda && error.response?.status === 409) {
        const conflito = interpretarConflitoVenda(textoDoBack(error), itensPedido);
        setErro(conflito.texto);
        setConflitoEstoque(conflito.estoque ?? null);
        if (conflito.bloqueia) setBloqueado(true);
        if (conflito.etapa) setEtapa(conflito.etapa);
      } else {
        showError(mensagemDeErro(error));
      }
    } finally {
      setSalvando(false);
    }
  };

  const passos = [
    {
      label: "Informações Gerais",
      color: etapa === 1 ? "#0056cb" : "#60a5fa",
      textColor: "#ffffff",
    },
    {
      label: "Peças",
      color: etapa === 2 ? "#0056cb" : "#e2e8f0",
      textColor: etapa === 2 ? "#ffffff" : "#64748b",
    },
  ];

  const titulo = modoVenda ? "Nova Venda" : modoEdicao ? "Editar Pedido" : "Novo Pedido";
  const textoSubmit = modoVenda ? "Gerar Venda" : modoEdicao ? "Salvar" : "Cadastrar";

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Logo />
        <h1>{titulo}</h1>

        <div className={styles.helpAction}>
          <HelpButton />
        </div>
      </header>

      <main className={styles.content}>
        <div className={styles.progressWrapper}>
          <ProgressoCadastro
            passos={passos}
            lineColor={etapa === 2 ? "#60a5fa" : "#e2e8f0"}
            etapaAtual={etapa}
            onEtapaChange={setEtapa}
            desabilitado={salvando}
          />
        </div>

        <form
          className={styles.form}
          onSubmit={cadastrarPedido}
          onKeyDown={tratarTecladoFormulario}
          noValidate
        >
          <section
            className={`${styles.card} ${etapa === 2 ? styles.cardPedido : ""}`}
            aria-labelledby={etapa === 1 ? "titulo-informacoes" : "titulo-pecas"}
          >
            {etapa === 1 ? (
              <>
                <h2 id="titulo-informacoes">Informações Gerais</h2>

                <div className={styles.generalGrid}>
                  <div className={styles.column}>
                    {!modoVenda && !modoEdicao ? (
                      <fieldset className={styles.tipoPedido}>
                        <legend>Tipo:</legend>
                        <label>
                          <input
                            type="radio"
                            name="tipo-pedido"
                            value="compra"
                            checked={formulario.tipo === "compra"}
                            onChange={atualizarCampo("tipo")}
                          />
                          Compra
                        </label>
                        <label>
                          <input
                            type="radio"
                            name="tipo-pedido"
                            value="cotacao"
                            checked={formulario.tipo === "cotacao"}
                            onChange={atualizarCampo("tipo")}
                          />
                          Cotação
                        </label>
                      </fieldset>
                    ) : (
                      // O tipo não muda na venda nem na edição
                      <div className={styles.readOnlyField}>
                        <span>Tipo:</span>
                        <strong>{rotuloTipo}</strong>
                      </div>
                    )}

                    {mostraCliente &&
                      (exigeCliente ? (
                        <div className={styles.requiredField}>
                          <BuscaContato
                            id="cliente-pedido"
                            rotulo="Cliente:"
                            tipo="cliente"
                            selecionado={clienteSelecionado}
                            onSelecionar={selecionarCliente}
                            onLimparErro={() => limparErroCampo("cliente")}
                            placeholder="Busque pelo nome da empresa ou do contato"
                            erro={errosFormulario.cliente}
                          />
                        </div>
                      ) : (
                        // Na saída o cliente é o da cotação de origem e não muda
                        <div className={styles.readOnlyField}>
                          <span>Cliente:</span>
                          <strong>{nomeCliente(movimentacaoOrigem?.cliente) || "---"}</strong>
                        </div>
                      ))}

                    {mostraFornecedor && (
                      <div className={styles.requiredField}>
                        <BuscaContato
                          id="fornecedor-pedido"
                          rotulo="Fornecedor:"
                          tipo="fornecedor"
                          selecionado={fornecedorSelecionado}
                          onSelecionar={selecionarFornecedor}
                          onLimparErro={() => limparErroCampo("fornecedor")}
                          placeholder="Busque pelo nome da empresa ou do contato"
                          erro={errosFormulario.fornecedor}
                        />
                      </div>
                    )}

                    <Input
                      id="numero-nota-fiscal"
                      label="Nº Nota Fiscal:"
                      value={formulario.numeroNotaFiscal}
                      onChange={atualizarCampo("numeroNotaFiscal", mascararNotaFiscal)}
                      placeholder="Somente números (até 9 dígitos)"
                    />

                    <Input
                      id="preco-imposto"
                      label="Preço do Imposto:"
                      value={formulario.precoImposto}
                      onChange={atualizarCampo("precoImposto", mascararMoeda)}
                      placeholder="R$ 0,00"
                      erro={errosFormulario.precoImposto}
                    />

                    <Input
                      id="preco-frete"
                      label="Preço Gasto Frete:"
                      value={formulario.precoFrete}
                      onChange={atualizarCampo("precoFrete", mascararMoeda)}
                      placeholder="R$ 0,00"
                      erro={errosFormulario.precoFrete}
                    />

                  </div>

                  <div className={styles.columnRight}>
                    <Input
                      id="data-prevista"
                      label="Data Prevista Entrega:"
                      type="date"
                      value={formulario.dataPrevista}
                      onChange={atualizarCampo("dataPrevista")}
                      erro={errosFormulario.dataPrevista}
                    />
                    <label
                      className={styles.textareaField}
                      htmlFor="observacoes-pedido"
                    >
                      <span>Observações:</span>
                      <textarea
                        id="observacoes-pedido"
                        value={formulario.observacoes}
                        onChange={atualizarCampo("observacoes")}
                        placeholder="Digite a descrição"
                        maxLength={MAX_OBSERVACOES}
                        aria-invalid={Boolean(errosFormulario.observacoes)}
                      />
                      <small style={{ fontSize: 12, color: "#64748b" }}>
                        {String(formulario.observacoes ?? "").length}/{MAX_OBSERVACOES}
                      </small>
                      <MensagemCampo>{errosFormulario.observacoes}</MensagemCampo>
                    </label>
                  </div>
                </div>

                {erro && <p className={styles.errorMessage}>{erro}</p>}

                <div className={styles.cardActionsRight}>
                  <Button
                    type="button"
                    estilo="editar"
                    onClick={avancarParaPecas}
                    disabled={salvando}
                  >
                    Próximo
                  </Button>
                </div>
              </>
            ) : (
              <>
                <h2 id="titulo-pecas">Peças</h2>

                {/* Na venda não há busca nem inclusão de peças: só altera quantidade ou remove */}
                {!modoVenda && (
                  <div className={styles.inventoryGrid}>
                    <div className={styles.searchField}>
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <circle cx="11" cy="11" r="7" />
                        <path d="m20 20-4-4" />
                      </svg>
                      <input
                        id="pesquisa-peca-pedido"
                        type="text"
                        value={pesquisaPeca}
                        onChange={(event) => {
                          setPesquisaPeca(event.target.value);
                          limparErroItemCampo("peca");
                        }}
                        // Enter dentro do <form> enviaria o pedido sem querer
                        onKeyDown={(event) => {
                          if (event.key === "Enter") event.preventDefault();
                        }}
                        placeholder="Busque pelo código interno da peça"
                      />
                    </div>
                    <MensagemCampo>{errosItem.peca}</MensagemCampo>

                    {carregandoItens ? (
                      <p className={styles.errorMessage}>Carregando peças...</p>
                    ) : itensDisponiveis.length > 0 ? (
                      <div className={styles.suggestionList}>
                        {itensFiltrados.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            className={styles.suggestionItem}
                            onClick={() => {
                              setPesquisaPeca(item.codigoInterno);
                              setErro("");
                            }}
                          >
                            {item.codigoInterno} · {item.marca ?? "---"}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <p className={styles.errorMessage}>Nenhuma peça disponível para este pedido.</p>
                    )}

                    <div className={styles.inlineInputs}>
                      <Input
                        id="preco-unitario"
                        label="Preço Unitário:"
                        value={precoUnitario}
                        onChange={(event) => {
                          limparErro();
                          setPrecoUnitario(mascararMoedaOpcional(event.target.value));
                          limparErroItemCampo("precoUnitario");
                        }}
                        placeholder="R$ 0,00"
                        erro={errosItem.precoUnitario}
                      />

                      <Input
                        id="quantidade-item"
                        label="Quantidade:"
                        value={quantidade}
                        onChange={(event) => {
                          limparErro();
                          setQuantidade(mascararQuantidade(event.target.value));
                          limparErroItemCampo("quantidade");
                        }}
                        placeholder="Somente números inteiros"
                        erro={errosItem.quantidade}
                      />
                    </div>

                    <div className={styles.addButton}>
                      <Button type="button" onClick={adicionarItem}>
                        Adicionar
                      </Button>
                    </div>
                  </div>
                )}

                {modoVenda && carregandoItens && (
                  <p className={styles.errorMessage}>Carregando peças da cotação...</p>
                )}

                {erro && <p className={styles.errorMessage}>{erro}</p>}

                <div className={styles.tableWrap}>
                  <table>
                    <thead>
                      <tr>
                        <th>Código Interno</th>
                        <th>{modoVenda ? "Quantidade" : "Quantidade Solicitada"}</th>
                        <th>Preço Unitário</th>
                        <th>Preço Total</th>
                        <th>Marca</th>
                        <th>Ações</th>
                      </tr>
                    </thead>
                    <tbody>
                      {itensPedido.map((item) => {
                        const semSaldo = conflitoEstoque?.itemId === item.itemId;

                        return (
                          <tr
                            key={item.id}
                            style={semSaldo ? { background: "#fef2f2" } : undefined}
                          >
                            <td>
                              {item.codigo}
                              {semSaldo && (
                                <small style={{ display: "block", color: "#b91c1c" }}>
                                  {conflitoEstoque.disponivel === 0
                                    ? "Sem estoque disponível"
                                    : `Disponível: ${conflitoEstoque.disponivel}`}
                                </small>
                              )}
                            </td>
                            <td>
                              {modoVenda ? (
                                <>
                                  <input
                                    type="text"
                                    inputMode="numeric"
                                    maxLength={MAX_DIGITOS_QUANTIDADE}
                                    value={item.quantidade}
                                    aria-label={`Quantidade da peça ${item.codigo}`}
                                    onChange={(event) =>
                                      alterarQuantidade(
                                        item.itemId,
                                        mascararQuantidade(event.target.value),
                                      )
                                    }
                                    // Enter dentro do <form> enviaria a venda sem querer
                                    onKeyDown={(event) => {
                                      if (event.key === "Enter") event.preventDefault();
                                    }}
                                    style={{ width: 80 }}
                                  />
                                  <small> de {quantidadeCotada(item.itemId)}</small>
                                  <MensagemCampo>{erroQuantidadeVenda(item)}</MensagemCampo>
                                </>
                              ) : (
                                item.quantidade
                              )}
                            </td>
                            <td>
                              {modoVenda ? (
                                <>
                                  <input
                                    type="text"
                                    inputMode="numeric"
                                    value={formatarMoeda(item.precoUnitario)}
                                    aria-label={`Preço unitário da peça ${item.codigo}`}
                                    onChange={(event) =>
                                      alterarPreco(item.itemId, lerMoeda(event.target.value))
                                    }
                                    // Enter dentro do <form> enviaria a venda sem querer
                                    onKeyDown={(event) => {
                                      if (event.key === "Enter") event.preventDefault();
                                    }}
                                    style={{ width: 120 }}
                                  />
                                  <MensagemCampo>{erroPrecoVenda(item)}</MensagemCampo>
                                </>
                              ) : (
                                formatarMoeda(item.precoUnitario)
                              )}
                            </td>
                            <td>
                              {formatarMoeda(
                                Number(item.quantidade) * lerNumero(item.precoUnitario),
                              )}
                            </td>
                            <td>{item.marca}</td>
                            <td>
                              <Button
                                type="button"
                                estilo="deletar"
                                onClick={() => removerItem(item.itemId)}
                              >
                                Remover
                              </Button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {!carregandoItens && itensPedido.length === 0 && (
                  <p className={styles.errorMessage}>
                    {modoVenda
                      ? "A venda precisa ter pelo menos uma peça."
                      : "Adicione pelo menos uma peça para cadastrar o pedido."}
                  </p>
                )}

                <div className={styles.cardActionsLeft}>
                  <Button
                    type="button"
                    estilo="editar"
                    onClick={() => setEtapa(1)}
                    disabled={salvando}
                  >
                    Anterior
                  </Button>
                </div>
              </>
            )}
          </section>
          <footer className={styles.footerActions}>
            <Button
              type="button"
              estilo="editar"
              onClick={() => voltarComFallback(navigate, "/pedidos")}
              disabled={salvando}
            >
              Cancelar
            </Button>

            <Button
              type="submit"
              disabled={
                bloqueado ||
                carregandoItens ||
                salvando ||
                itensPedido.length === 0
              }
            >
              {salvando ? "Salvando..." : textoSubmit}
            </Button>
          </footer>
        </form>
      </main>
    </div>
  );
}

export default CadastrarPedido;