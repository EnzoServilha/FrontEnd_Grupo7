import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { api } from "../provider/api";
import { voltarComFallback } from "../utils/navigation";
import Button from "../components/Button";
import Input from "../components/Input";
import Logo from "../components/Logo";
import ProgressoCadastro from "../components/ProgressoCadastro";
import baseStyles from "./CadastrarCliente.module.css";
import styles from "./CadastrarFornecedor.module.css";
import {
  mascaraCep,
  mascaraTelefone,
  mascaraCnpj,
  somenteDigitos,
} from "../utils/masks";
import {
  emailValido,
  cepValido,
  telefoneValido,
  cnpjValido,
} from "../utils/validations";
import { useCep } from "../hooks/useCep";
import { compararEndereco } from "../utils/endereco";
import ConfirmarEndereco from "../components/ConfirmarEndereco";
import { tratarTecladoFormulario } from "../utils/formulario";
import { useFeedback } from "../components/FeedbackProvider";
import HelpButton from "../helpfeat/HelpButton";

const formularioInicial = {
  nome: "",
  nomeContato: "",
  cnpj: "",
  razaoSocial: "",
  telefone: "",
  email: "",
  observacoes: "",
  categorias: [],
  marcas: [],
  cep: "",
  uf: "",
  cidade: "",
  bairro: "",
  logradouro: "",
  numero: "",
  complemento: "",
};

const normalizarTexto = (valor = "") => String(valor).trim().toLowerCase();

// Separa os nomes digitados em: IDs de itens já cadastrados e ativos,
// e nomes novos. O backend busca/reativa/cria os novos e associa ao fornecedor.
const separarExistentesENovos = (nomes, opcoes) => {
  const mapa = new Map(
    (opcoes || [])
      .filter((opcao) => opcao.ativo !== false)
      .map((opcao) => [normalizarTexto(opcao.nome), opcao.id]),
  );

  const ids = [];
  const novos = [];

  (nomes || []).forEach((nome) => {
    const id = mapa.get(normalizarTexto(nome));
    if (id !== undefined && id !== null) ids.push(id);
    else novos.push(String(nome).trim());
  });

  return { ids, novos };
};

function CampoTags({
  id,
  label,
  placeholder,
  valores,
  opcoesDisponiveis,
  onAdicionar,
  onRemover,
  mensagemNaoEncontrada,
}) {
  const [novoValor, setNovoValor] = useState("");
  const [mostrarSugestoes, setMostrarSugestoes] = useState(false);

  const valorBusca = novoValor.trim().toLowerCase();
  const sugestoes = valorBusca
    ? (opcoesDisponiveis || [])
      .filter((opcao) => {
        const nome = String(opcao.nome ?? "").trim().toLowerCase();
        return (
          nome.includes(valorBusca) &&
          !valores.some(
            (valorExistente) =>
              String(valorExistente).trim().toLowerCase() === nome,
          )
        );
      })
      .slice(0, 6)
    : [];

  const adicionar = (valorInformado = novoValor) => {
    const valor = String(valorInformado || "").trim();
    if (!valor) return;
    onAdicionar(valor);
    setNovoValor("");
    setMostrarSugestoes(false);
  };

  return (
    <div className={styles.tagField}>
      <label htmlFor={id}>{label}</label>
      <div className={styles.tagInput} style={{ position: "relative" }}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-4-4" />
        </svg>
        <input
          id={id}
          type="text"
          value={novoValor}
          placeholder={placeholder}
          onChange={(event) => {
            setNovoValor(event.target.value);
            setMostrarSugestoes(true);
          }}
          onFocus={() => setMostrarSugestoes(true)}
          onBlur={() => {
            setTimeout(() => setMostrarSugestoes(false), 120);
          }}
          onKeyDown={(event) => {
            // Deixa o formulário tratar Ctrl + Enter.
            if (event.ctrlKey && event.key === "Enter") {
              return;
            }
            // Enter ou vírgula adicionam a categoria/marca.
            if (event.key === "Enter" || event.key === ",") {
              event.preventDefault();
              event.stopPropagation();
              adicionar();
            }
          }}
          maxLength={100}
        />

        {mostrarSugestoes && (
          <div
            style={{
              position: "absolute",
              top: "calc(100% + 8px)",
              left: 0,
              right: 0,
              background: "#fff",
              border: "1px solid #d1d5db",
              borderRadius: "8px",
              boxShadow: "0 8px 20px rgba(15, 23, 42, 0.12)",
              zIndex: 20,
              maxHeight: "180px",
              overflowY: "auto",
            }}
          >
            {sugestoes.length > 0 ? (
              sugestoes.map((opcao, index) => (
                <button
                  key={`${opcao.id ?? opcao.nome}-${index}`}
                  type="button"
                  title={opcao.nome}
                  onMouseDown={(event) => {
                    event.preventDefault();
                    adicionar(opcao.nome);
                  }}
                  style={{
                    width: "100%",
                    textAlign: "left",
                    border: "none",
                    background: "transparent",
                    padding: "10px 12px",
                    cursor: "pointer",
                    color: "#0f172a",
                  }}
                >
                  {opcao.nome}
                </button>
              ))
            ) : valorBusca ? (
              <button
                type="button"
                onMouseDown={(event) => {
                  event.preventDefault();
                  adicionar();
                }}
                style={{
                  width: "100%",
                  textAlign: "left",
                  border: "none",
                  background: "transparent",
                  padding: "10px 12px",
                  cursor: "pointer",
                  color: "#0056cb",
                  fontSize: "0.85rem",
                }}
              >
                {mensagemNaoEncontrada} Adicionar "{novoValor.trim()}"
              </button>
            ) : null}
          </div>
        )}
      </div>
      <div className={styles.tagList} aria-label={`${label} adicionadas`}>
        {valores.map((valor, index) => (
          <button
            type="button"
            className={styles.tagChip}
            key={`${valor}-${index}`}
            title={valor}
            aria-label={`Remover ${valor}`}
            onClick={() => onRemover(index)}
          >
            {valor}
          </button>
        ))}
      </div>
    </div>
  );
}

const camposFornecedor = [
  ["nome", "nome-fornecedor", 1],
  ["cnpj", "cnpj-fornecedor", 1],
  ["telefone", "telefone-fornecedor", 1],
  ["email", "email-fornecedor", 1],
  ["cep", "cep-fornecedor", 2],
  ["uf", "uf-fornecedor", 2],
];

const ufsValidas = new Set(
  "AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO"
    .split(" "),
);

function validarFornecedor(dados) {
  const erros = {};

  if (!dados.nome.trim()) {
    erros.nome = "Informe o nome do fornecedor.";
  }

  if (!dados.cnpj.trim()) {
    erros.cnpj = "Informe o CNPJ do fornecedor.";
  } else if (!cnpjValido(dados.cnpj)) {
    erros.cnpj = "Informe um CNPJ válido.";
  }

  if (dados.telefone.trim() && !telefoneValido(dados.telefone)) {
    erros.telefone = "Informe um telefone com DDD e 10 ou 11 números.";
  }

  if (dados.email.trim() && !emailValido(dados.email)) {
    erros.email =
      "Informe um e-mail válido, como nome@exemplo.com, ou deixe o campo vazio.";
  }

  if (dados.cep.trim() && !cepValido(dados.cep)) {
    erros.cep = "Informe um CEP com 8 números.";
  }

  if (
    dados.uf.trim() &&
    !ufsValidas.has(dados.uf.trim().toUpperCase())
  ) {
    erros.uf = "Informe uma UF válida.";
  }

  return erros;
}

function CadastrarFornecedor() {
  const { showError, showSuccess } = useFeedback();
  const navigate = useNavigate();
  const location = useLocation();
  const fornecedorId = location.state?.fornecedorId ?? null;
  const modoEdicao = Boolean(fornecedorId);
  const [etapa, setEtapa] = useState(1);
  const [formulario, setFormulario] = useState(formularioInicial);
  const [categoriasDisponiveis, setCategoriasDisponiveis] = useState([]);
  const [marcasDisponiveis, setMarcasDisponiveis] = useState([]);
  const [fornecedorAtual, setFornecedorAtual] = useState(null);
  const [erros, setErros] = useState({});
  const [focoErro, setFocoErro] = useState(null);
  const [salvando, setSalvando] = useState(false);
  const {
    buscarCep,
    cancelarConsulta,
    consultando,
    erroConsulta,
  } = useCep();
  const [confirmacaoEndereco, setConfirmacaoEndereco] = useState(null);

  useEffect(() => {
    if (!focoErro) return;

    document.getElementById(focoErro.id)?.focus();
  }, [focoErro, etapa]);

  useEffect(() => {
    const buscarOpcoes = async () => {
      try {
        const [respostaCategorias, respostaMarcas] = await Promise.all([
          api.get("/categorias/administracao?ativo=todos"),
          api.get("/marcas/administracao?ativo=todos"),
        ]);

        setCategoriasDisponiveis(respostaCategorias.data || []);
        setMarcasDisponiveis(respostaMarcas.data || []);
      } catch (error) {
        console.error("Erro ao carregar categorias e marcas:", error);
      }
    };

    const carregarFornecedorParaEdicao = async () => {
      if (!modoEdicao) return;

      try {
        const resposta = await api.get(`/fornecedores/${fornecedorId}`);
        const dadosFornecedor = resposta.data || {};

        setFornecedorAtual(dadosFornecedor);
        setFormulario({
          ...formularioInicial,
          nome: dadosFornecedor.nomeEmpresa || "",
          nomeContato: dadosFornecedor.nomeContato || "",
          cnpj: dadosFornecedor.cnpj || "",
          razaoSocial: dadosFornecedor.razaoSocial || "",
          telefone: dadosFornecedor.telefone || "",
          email: dadosFornecedor.email || "",
          observacoes: dadosFornecedor.observacoes || "",
          categorias: Array.isArray(dadosFornecedor.categoria)
            ? dadosFornecedor.categoria.map((item) => item?.nome || "").filter(Boolean)
            : [],
          marcas: Array.isArray(dadosFornecedor.marcas)
            ? dadosFornecedor.marcas.map((item) => item?.nome || "").filter(Boolean)
            : [],
          cep: dadosFornecedor.endereco?.cep || "",
          uf: dadosFornecedor.endereco?.uf || "",
          cidade: dadosFornecedor.endereco?.cidade || "",
          bairro: dadosFornecedor.endereco?.bairro || "",
          logradouro: dadosFornecedor.endereco?.logradouro || "",
          numero: dadosFornecedor.endereco?.numero || "",
          complemento: dadosFornecedor.endereco?.complemento || "",
        });
      } catch (error) {
        console.error("Erro ao carregar fornecedor para edição:", error);
        showError(
          error?.response?.data?.message ||
          "Não foi possível carregar os dados do fornecedor para edição.",
        );
        voltarParaFornecedores();
      }
    };

    buscarOpcoes();
    carregarFornecedorParaEdicao();
  }, [fornecedorId, modoEdicao]);

  const atualizarCampo = (campo) => (event) => {
    let valor = event.target.value;

    if (campo === "cep") {
      cancelarConsulta();
    }

    if (campo === "telefone") {
      valor = mascaraTelefone(valor);
    } else if (campo === "cep") {
      valor = mascaraCep(valor);
    } else if (campo === "cnpj") {
      valor = mascaraCnpj(valor);
    } else if (campo === "uf") {
      valor = valor.toUpperCase();
    }

    const proximoFormulario = {
      ...formulario,
      [campo]: valor,
    };

    setFormulario(proximoFormulario);

    setErros((atuais) => {
      // Não cria um erro novo enquanto o usuário digita.
      if (!atuais[campo]) return atuais;

      const novos = { ...atuais };
      const verificacao = validarFornecedor(proximoFormulario);

      if (verificacao[campo]) {
        novos[campo] = verificacao[campo];
      } else {
        delete novos[campo];
      }

      return novos;
    });
  };

  const adicionarTag = (campo, valor) => {
    const texto = String(valor || "").trim();
    if (!texto) return;

    setFormulario((dadosAtuais) => {
      const listaAtual = dadosAtuais[campo] || [];
      const jaExiste = listaAtual.some(
        (item) => normalizarTexto(item) === normalizarTexto(texto),
      );

      if (jaExiste) {
        return dadosAtuais;
      }

      return {
        ...dadosAtuais,
        [campo]: [...listaAtual, texto],
      };
    });
  };

  const removerTag = (campo, index) => {
    setFormulario((dadosAtuais) => ({
      ...dadosAtuais,
      [campo]: dadosAtuais[campo].filter((_, itemIndex) => itemIndex !== index),
    }));
  };

  const voltarParaFornecedores = () => {
    const retorno = location.state?.retornoPeca;

    if (retorno) {
      navigate(retorno.destino, {
        state: retorno.estado,
        replace: true,
      });
      return;
    }

    navigate("/contatos", {
      state: {
        tipoAtivo: "fornecedores",
      },
    });
  };

  const cancelarCadastro = () => {
    const retorno = location.state?.retornoPeca;

    if (retorno) {
      navigate(retorno.destino, { state: retorno.estado, replace: true });
      return;
    }

    voltarComFallback(navigate, "/contatos", {
      state: { tipoAtivo: "fornecedores" },
    });
  };

  const preencherEnderecoPeloCep = async () => {
    const cepConsultado = formulario.cep;
    const endereco = await buscarCep(cepConsultado);

    if (!endereco) return;

    setFormulario((atual) => {
      if (atual.cep !== cepConsultado) return atual;

      return {
        ...atual,
        ...endereco,
      };
    });

    const verificacao = validarFornecedor({
      ...formulario,
      ...endereco,
    });

    setErros((atuais) => {
      const novos = { ...atuais };

      for (const campo of Object.keys(endereco)) {
        if (!atuais[campo]) continue;

        if (verificacao[campo]) {
          novos[campo] = verificacao[campo];
        } else {
          delete novos[campo];
        }
      }

      return novos;
    });
  };

  const salvarFornecedor = async (dados) => {
    setSalvando(true);

    try {
      const dadosEndereco = {
        cep: somenteDigitos(dados.cep) || null,
        uf: dados.uf.trim().toUpperCase() || null,
        cidade: dados.cidade.trim() || null,
        bairro: dados.bairro.trim() || null,
        logradouro: dados.logradouro.trim() || null,
        numero: dados.numero.trim() || null,
        complemento: dados.complemento.trim() || null,
      };

      const temDadosEndereco = Object.values(dadosEndereco).some((valor) =>
        Boolean(valor),
      );

      let enderecoId = modoEdicao && fornecedorAtual?.endereco?.id
        ? fornecedorAtual.endereco.id
        : null;

      if (temDadosEndereco) {
        if (modoEdicao && fornecedorAtual?.endereco?.id) {
          await api.put(`/enderecos/${fornecedorAtual.endereco.id}`, dadosEndereco);
        } else {
          const responseEndereco = await api.post("/enderecos", dadosEndereco);
          enderecoId = responseEndereco.data?.id ?? null;
        }
      }

      const categorias = separarExistentesENovos(
        dados.categorias,
        categoriasDisponiveis,
      );
      const marcas = separarExistentesENovos(dados.marcas, marcasDisponiveis);

      const payloadFornecedor = {
        razaoSocial: dados.razaoSocial.trim() || null,
        cnpj: dados.cnpj.toUpperCase().replace(/[.\/\s-]/g, ""),
        nomeContato: dados.nomeContato.trim() || null,
        nomeEmpresa: dados.nome.trim(),
        telefone: somenteDigitos(dados.telefone) || null,
        email: dados.email.trim() || null,
        observacoes: dados.observacoes.trim() || null,
        categoriaId: categorias.ids,
        categoriasNovas: categorias.novos,
        marcaId: marcas.ids,
        marcasNovas: marcas.novos,
        enderecoId,
      };

      if (modoEdicao) {
        await api.put(`/fornecedores/${fornecedorId}`, payloadFornecedor);
      } else {
        await api.post("/fornecedores", payloadFornecedor);
      }

      showSuccess(`Fornecedor ${modoEdicao ? "atualizado" : "cadastrado"} com sucesso.`);
      voltarParaFornecedores();
    } catch (error) {
      console.error("Erro ao salvar fornecedor:", error);

      if (error?.response?.status === 409) {
        setErros((atuais) => ({
          ...atuais,
          cnpj:
            "Não foi possível salvar por conflito com um registro existente. Confira se este CNPJ já está cadastrado.",
        }));

        setEtapa(1);
        setFocoErro({ id: "cnpj-fornecedor" });
        return;
      }

      showError(
        error?.response?.data?.message ||
        `Não foi possível ${modoEdicao ? "atualizar" : "cadastrar"
        } o fornecedor. Verifique os dados e tente novamente.`,
      );
    } finally {
      setSalvando(false);
    }
  };

  const cadastrarFornecedor = async (event) => {
    event.preventDefault();

    if (salvando || consultando || confirmacaoEndereco) return;

    const encontrados = validarFornecedor(formulario);
    setErros(encontrados);

    if (Object.keys(encontrados).length > 0) {
      const primeiro = camposFornecedor.find(
        ([campo]) => encontrados[campo],
      );

      if (primeiro) {
        const [, id, etapaDoErro] = primeiro;

        setEtapa(etapaDoErro);
        setFocoErro({ id });
      }

      return;
    }

    const dados = {
      ...formulario,
      categorias: [...formulario.categorias],
      marcas: [...formulario.marcas],
    };

    if (dados.cep.trim()) {
      setSalvando(true);

      const enderecoEncontrado = await buscarCep(dados.cep);

      if (!enderecoEncontrado) {
        setConfirmacaoEndereco({
          dados,
          diferencas: [],
          aviso:
            "Não foi possível conferir o endereço pelo CEP informado. Deseja continuar e salvar os dados como foram preenchidos?",
        });

        setSalvando(false);
        return;
      }

      const diferencas = compararEndereco(dados, enderecoEncontrado);

      if (diferencas.length > 0) {
        setConfirmacaoEndereco({
          dados,
          diferencas,
          aviso: "",
        });

        setSalvando(false);
        return;
      }
    }

    await salvarFornecedor(dados);
  };

  const revisarEndereco = () => {
    setConfirmacaoEndereco(null);
    setEtapa(2);
    setFocoErro({ id: "cep-fornecedor" });
  };

  const continuarSalvamento = () => {
    if (!confirmacaoEndereco || salvando) return;

    const dados = confirmacaoEndereco.dados;

    setConfirmacaoEndereco(null);
    salvarFornecedor(dados);
  };

  const passos = [
    {
      label: "Informações Gerais",
      color: etapa === 1 ? "#0056cb" : "#60a5fa",
      textColor: "#ffffff",
    },
    {
      label: "Endereço",
      color: etapa === 2 ? "#0056cb" : "#e2e8f0",
      textColor: etapa === 2 ? "#ffffff" : "#64748b",
    },
  ];

  return (
    <div className={baseStyles.page}>
      <header className={baseStyles.header}>
        <Logo />
        <h1>{modoEdicao ? "Editar Fornecedor" : "Cadastrar Fornecedor"}</h1>

        <div className={baseStyles.helpAction}>
          <HelpButton />
        </div>
      </header>

      <main className={baseStyles.content}>
        <div className={`${baseStyles.progressWrapper} ${styles.progressWrapper}`}>
          <ProgressoCadastro
            passos={passos}
            lineColor={etapa === 2 ? "#60a5fa" : "#e2e8f0"}
            etapaAtual={etapa}
            onEtapaChange={setEtapa}
            desabilitado={salvando}
          />
        </div>

        <form
          className={baseStyles.form}
          onSubmit={cadastrarFornecedor}
          onKeyDown={tratarTecladoFormulario}
          noValidate
        >
          <fieldset
            className={baseStyles.formFields}
            disabled={salvando}
          >
            <section
              className={`${baseStyles.card} ${styles.card} ${styles.validationCard} ${etapa === 2
                ? `${baseStyles.addressCard} ${styles.addressCard}`
                : ""
                }`}
              aria-labelledby={
                etapa === 1
                  ? "titulo-informacoes-fornecedor"
                  : "titulo-endereco-fornecedor"
              }
            >
              {etapa === 1 ? (
                <>
                  <h2 id="titulo-informacoes-fornecedor">Informações Gerais</h2>

                  <div className={styles.generalGrid}>
                    <div className={baseStyles.column}>
                      <div className={styles.requiredField}>
                        <Input
                          id="nome-fornecedor"
                          label="Nome:"
                          value={formulario.nome}
                          onChange={atualizarCampo("nome")}
                          placeholder="Digite o nome do fornecedor"
                          maxLength={100}
                          required
                          erro={erros.nome}
                        />
                      </div>
                      <Input
                        id="contato-fornecedor"
                        label="Nome do Contato:"
                        value={formulario.nomeContato}
                        onChange={atualizarCampo("nomeContato")}
                        placeholder="Digite o contato do fornecedor"
                        maxLength={100}
                      />
                      <div className={styles.requiredField}>
                        <Input
                          id="cnpj-fornecedor"
                          label="CNPJ:"
                          value={formulario.cnpj}
                          onChange={atualizarCampo("cnpj")}
                          placeholder="00.000.000/0000-00"
                          inputMode="text"
                          required
                          erro={erros.cnpj}
                        />
                      </div>
                      <label
                        className={baseStyles.textareaField}
                        htmlFor="razao-social-fornecedor"
                      >
                        <span>Razão Social:</span>
                        <textarea
                          id="razao-social-fornecedor"
                          value={formulario.razaoSocial}
                          onChange={atualizarCampo("razaoSocial")}
                          placeholder="Digite a razão social do fornecedor"
                          maxLength={150}
                        />
                      </label>
                    </div>

                    <div className={`${baseStyles.column} ${styles.middleColumn}`}>
                      <Input
                        id="telefone-fornecedor"
                        label="Telefone:"
                        type="tel"
                        value={formulario.telefone}
                        onChange={atualizarCampo("telefone")}
                        placeholder="(11) 99999-9999"
                        erro={erros.telefone}
                      />
                      <Input
                        id="email-fornecedor"
                        label="Email:"
                        type="email"
                        value={formulario.email}
                        onChange={atualizarCampo("email")}
                        placeholder="Digite o email do fornecedor"
                        maxLength={100}
                        erro={erros.email}
                      />
                      <label
                        className={baseStyles.textareaField}
                        htmlFor="observacoes-fornecedor"
                      >
                        <span>Observações:</span>
                        <textarea
                          id="observacoes-fornecedor"
                          value={formulario.observacoes}
                          onChange={atualizarCampo("observacoes")}
                          placeholder="Digite observações sobre o fornecedor"
                        />
                      </label>
                    </div>

                    <div className={styles.tagsColumn}>
                      <CampoTags
                        id="categorias-fornecedor"
                        label="Categorias:"
                        placeholder="Adicione categorias para o fornecedor"
                        valores={formulario.categorias}
                        opcoesDisponiveis={categoriasDisponiveis}
                        onAdicionar={(valor) => adicionarTag("categorias", valor)}
                        onRemover={(index) => removerTag("categorias", index)}
                        mensagemNaoEncontrada="Nenhuma categoria com esse nome."
                      />
                      <CampoTags
                        id="marcas-fornecedor"
                        label="Marcas:"
                        placeholder="Adicione marcas para o fornecedor"
                        valores={formulario.marcas}
                        opcoesDisponiveis={marcasDisponiveis}
                        onAdicionar={(valor) => adicionarTag("marcas", valor)}
                        onRemover={(index) => removerTag("marcas", index)}
                        mensagemNaoEncontrada="Nenhuma marca com esse nome."
                      />
                    </div>
                  </div>

                  <div
                    className={`${baseStyles.cardActionsRight} ${styles.cardAction}`}
                  >
                    <Button
                      type="button"
                      estilo="editar"
                      onClick={() => setEtapa(2)}
                    >
                      Próximo
                    </Button>
                  </div>
                </>
              ) : (
                <>
                  <h2 id="titulo-endereco-fornecedor">Endereço</h2>

                  <div className={`${baseStyles.addressGrid} ${styles.addressGrid}`}>
                    <div className={baseStyles.column}>
                      <div className={baseStyles.cepField}>
                        <Input
                          id="cep-fornecedor"
                          label="CEP:"
                          value={formulario.cep}
                          onChange={atualizarCampo("cep")}
                          placeholder="00000-000"
                          erro={erros.cep}
                          inputMode="numeric"
                          autoComplete="postal-code"
                          maxLength={9}
                        />

                        <button
                          type="button"
                          className={baseStyles.cepButton}
                          onClick={preencherEnderecoPeloCep}
                          disabled={
                            salvando ||
                            consultando ||
                            !cepValido(formulario.cep)
                          }
                          aria-describedby={
                            erroConsulta ? "consulta-cep-fornecedor-erro" : undefined
                          }
                        >
                          {consultando ? "Consultando..." : "Preencher automaticamente"}
                        </button>

                        <div aria-live="polite">
                          {erroConsulta && (
                            <p
                              id="consulta-cep-fornecedor-erro"
                              className={baseStyles.cepError}
                            >
                              {erroConsulta}
                            </p>
                          )}
                        </div>
                      </div>
                      <Input
                        id="uf-fornecedor"
                        label="UF:"
                        value={formulario.uf}
                        onChange={atualizarCampo("uf")}
                        placeholder="Digite a UF do fornecedor"
                        erro={erros.uf}
                      />
                      <Input
                        id="cidade-fornecedor"
                        label="Cidade:"
                        value={formulario.cidade}
                        onChange={atualizarCampo("cidade")}
                        placeholder="Digite a cidade do fornecedor"
                        maxLength={100}
                      />
                      <Input
                        id="bairro-fornecedor"
                        label="Bairro:"
                        value={formulario.bairro}
                        onChange={atualizarCampo("bairro")}
                        placeholder="Digite o bairro do fornecedor"
                        maxLength={100}
                      />
                    </div>

                    <div className={`${baseStyles.column} ${baseStyles.addressRightColumn}`}>
                      <Input
                        id="logradouro-fornecedor"
                        label="Logradouro:"
                        value={formulario.logradouro}
                        onChange={atualizarCampo("logradouro")}
                        placeholder="Digite o logradouro do fornecedor"
                        maxLength={150}
                      />
                      <Input
                        id="numero-fornecedor"
                        label="Número:"
                        value={formulario.numero}
                        onChange={atualizarCampo("numero")}
                        placeholder="Digite o número do fornecedor"
                        maxLength={20}
                      />
                      <Input
                        id="complemento-fornecedor"
                        label="Complemento:"
                        value={formulario.complemento}
                        onChange={atualizarCampo("complemento")}
                        placeholder="Digite o complemento do fornecedor"
                        maxLength={100}
                      />
                    </div>
                  </div>

                  <div
                    className={`${baseStyles.cardActionsLeft} ${styles.cardAction}`}
                  >
                    <Button
                      type="button"
                      estilo="editar"
                      onClick={() => setEtapa(1)}
                    >
                      Anterior
                    </Button>
                  </div>
                </>
              )}
            </section>

            <footer
              className={`${baseStyles.footerActions} ${styles.footerActions}`}
            >
              <Button
                type="button"
                estilo="editar"
                onClick={cancelarCadastro}
              >
                {location.state?.retornoPeca ? "Voltar para peça" : "Cancelar"}
              </Button>
              <Button
                type="submit"
                disabled={salvando || consultando}
              >
                {salvando
                  ? consultando
                    ? "Conferindo endereço..."
                    : "Salvando..."
                  : modoEdicao
                    ? "Salvar Alterações"
                    : "Cadastrar"}
              </Button>
            </footer>
          </fieldset>
        </form>
        <ConfirmarEndereco
          aberto={Boolean(confirmacaoEndereco)}
          diferencas={confirmacaoEndereco?.diferencas ?? []}
          aviso={confirmacaoEndereco?.aviso ?? ""}
          onRevisar={revisarEndereco}
          onContinuar={continuarSalvamento}
        />
      </main>
    </div>
  );
}

export default CadastrarFornecedor;