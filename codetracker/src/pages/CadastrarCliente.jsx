import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { api } from "../provider/api";
import { voltarComFallback } from "../utils/navigation";
import Button from "../components/Button";
import Input from "../components/Input";
import Logo from "../components/Logo";
import ProgressoCadastro from "../components/ProgressoCadastro";
import styles from "./CadastrarCliente.module.css";
import {
  mascaraCep,
  mascaraTelefone,
  mascaraCpf,
  mascaraCnpj,
  somenteDigitos,
} from "../utils/masks";
import {
  emailValido,
  cepValido,
  telefoneValido,
  cpfValido,
  cnpjValido,
} from "../utils/validations";
import { useCep } from "../hooks/useCep";
import ConfirmarEndereco from "../components/ConfirmarEndereco";
import { compararEndereco } from "../utils/endereco";
import { useFeedback } from "../components/FeedbackProvider";
import { tratarTecladoFormulario } from "../utils/formulario";
import HelpButton from "../helpfeat/HelpButton";

const formularioInicial = {
  tipo: "empresa",
  nome: "",
  cnpj: "",
  telefone: "",
  email: "",
  observacoes: "",
  nomeContato: "",
  cep: "",
  uf: "",
  cidade: "",
  bairro: "",
  logradouro: "",
  numero: "",
  complemento: "",
};
// Campo, ID do input, etapa, limite e nome para as mensagens.
const camposCliente = [
  ["nome", "nome-cliente", 1, 100, "Nome"],
  ["cnpj", "cnpj-cliente", 1, 18, "Documento"],
  ["telefone", "telefone-cliente", 1, 20, "Telefone"],
  ["email", "email-cliente", 1, 100, "E-mail"],
  ["nomeContato", "contato-cliente", 1, 150, "Nome do contato"],
  ["cep", "cep-cliente", 2, 10, "CEP"],
  ["uf", "uf-cliente", 2, 2, "UF"],
  ["cidade", "cidade-cliente", 2, 100, "Cidade"],
  ["bairro", "bairro-cliente", 2, 100, "Bairro"],
  ["logradouro", "logradouro-cliente", 2, 150, "Logradouro"],
  ["numero", "numero-cliente", 2, 20, "Número"],
  ["complemento", "complemento-cliente", 2, 100, "Complemento"],
];

const ufsValidas = new Set(
  "AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO"
    .split(" "),
);

function validarCliente(dados) {
  const erros = {};

  for (const [campo, , , limite, nome] of camposCliente) {
    const valor = String(dados[campo] ?? "").trim();

    if (valor.length > limite) {
      erros[campo] = `${nome} deve ter até ${limite} caracteres.`;
    }
  }

  if (!dados.nome.trim()) {
    erros.nome = "Informe o nome do cliente.";
  }

  if (dados.cnpj.trim() && !erros.cnpj) {
    const documentoValido =
      dados.tipo === "pessoa"
        ? cpfValido(dados.cnpj)
        : cnpjValido(dados.cnpj);

    if (!documentoValido) {
      erros.cnpj =
        dados.tipo === "pessoa"
          ? "Informe um CPF válido."
          : "Informe um CNPJ válido.";
    }
  }

  if (
    dados.telefone.trim() &&
    !erros.telefone &&
    !telefoneValido(dados.telefone)
  ) {
    erros.telefone = "Informe um telefone com DDD e 10 ou 11 números.";
  }

  if (dados.email.trim() && !erros.email && !emailValido(dados.email)) {
    erros.email = "Informe um e-mail válido, como nome@exemplo.com, ou deixe o campo vazio.";
  }

  if (dados.cep.trim() && !erros.cep && !cepValido(dados.cep)) {
    erros.cep = "Informe um CEP com 8 números.";
  }

  if (
    dados.uf.trim() &&
    !erros.uf &&
    !ufsValidas.has(dados.uf.trim().toUpperCase())
  ) {
    erros.uf = "Informe uma UF válida.";
  }

  return erros;
}

function CadastrarCliente() {
  const { showError, showSuccess } = useFeedback();
  const navigate = useNavigate();
  const location = useLocation();
  const clienteId = location.state?.clienteId ?? null;
  const modoEdicao = Boolean(clienteId);
  const [etapa, setEtapa] = useState(1);
  const [formulario, setFormulario] = useState(formularioInicial);
  const [clienteAtual, setClienteAtual] = useState(null);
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

    const campo = document.getElementById(focoErro.id);
    campo?.focus();
  }, [focoErro, etapa]);

  useEffect(() => {
    const carregarClienteParaEdicao = async () => {
      if (!modoEdicao) return;

      try {
        const resposta = await api.get("/clientes?pagina=0&tamanho=1000");
        const itens = resposta.data?.conteudo || [];
        const clienteEncontrado = itens.find(
          (item) => Number(item.id) === Number(clienteId),
        );

        const dadosCliente = clienteEncontrado || resposta.data || {};

        const documento = String(dadosCliente.cpfCnpj ?? "")
          .replace(/[.\/\s-]/g, "");

        const tipoCliente = /^\d{11}$/.test(documento)
          ? "pessoa"
          : "empresa";

        setClienteAtual(dadosCliente);
        setFormulario({
          ...formularioInicial,
          tipo: tipoCliente,
          nome: dadosCliente.nomeEmpresa || "",
          cnpj: dadosCliente.cpfCnpj || "",
          telefone: dadosCliente.telefone || "",
          email: dadosCliente.email || "",
          observacoes: dadosCliente.observacoes || "",
          nomeContato: dadosCliente.nomeContato || "",
          cep: dadosCliente.endereco?.cep || "",
          uf: dadosCliente.endereco?.uf || "",
          cidade: dadosCliente.endereco?.cidade || "",
          bairro: dadosCliente.endereco?.bairro || "",
          logradouro: dadosCliente.endereco?.logradouro || "",
          numero: dadosCliente.endereco?.numero || "",
          complemento: dadosCliente.endereco?.complemento || "",
        });
      } catch (error) {
        console.error("Erro ao carregar cliente para edição:", error);
        showError(
          error?.response?.data?.message ||
          "Não foi possível carregar os dados do cliente para edição.",
        );
        voltarParaClientes();
      }
    };

    carregarClienteParaEdicao();
  }, [clienteId, modoEdicao]);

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
      valor =
        formulario.tipo === "pessoa"
          ? mascaraCpf(valor)
          : mascaraCnpj(valor);
    } else if (campo === "uf") {
      valor = valor.toUpperCase();
    }

    const proximoFormulario = {
      ...formulario,
      [campo]: valor,
    };

    setFormulario(proximoFormulario);

    setErros((atuais) => {
      const novos = { ...atuais };
      const verificacao = validarCliente(proximoFormulario);

      const camposParaRever =
        campo === "tipo" ? ["cnpj"] : [campo];

      for (const nomeCampo of camposParaRever) {
        // Só acompanha campos que já estavam com erro.
        if (!atuais[nomeCampo]) continue;

        if (verificacao[nomeCampo]) {
          novos[nomeCampo] = verificacao[nomeCampo];
        } else {
          delete novos[nomeCampo];
        }
      }

      return novos;
    });
  };

  const voltarParaClientes = (novoCliente) => {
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
        tipoAtivo: "clientes",
        novoCliente,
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
      state: { tipoAtivo: "clientes" },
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

    // Reavalia apenas erros que já estavam aparecendo.
    const verificacao = validarCliente({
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

  const salvarCliente = async (dados) => {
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

      const temDadosEndereco = Object.values(dadosEndereco).some(Boolean);

      let enderecoId =
        modoEdicao && clienteAtual?.endereco?.id
          ? clienteAtual.endereco.id
          : null;

      if (temDadosEndereco) {
        if (modoEdicao && clienteAtual?.endereco?.id) {
          await api.put(
            `/enderecos/${clienteAtual.endereco.id}`,
            dadosEndereco,
          );
        } else {
          const respostaEndereco = await api.post(
            "/enderecos",
            dadosEndereco,
          );

          enderecoId = respostaEndereco.data?.id ?? null;
        }
      }

      const payloadCliente = {
        nomeEmpresa: dados.nome.trim(),
        nomeContato: dados.nomeContato.trim() || null,
        cpfCnpj:
          dados.cnpj.toUpperCase().replace(/[.\/\s-]/g, "") || null,
        telefone: somenteDigitos(dados.telefone) || null,
        email: dados.email.trim() || null,
        observacoes: dados.observacoes.trim() || null,
        enderecoId,
      };

      if (modoEdicao) {
        await api.put(`/clientes/${clienteId}`, payloadCliente);
      } else {
        await api.post("/clientes", payloadCliente);
      }

      showSuccess(`Cliente ${modoEdicao ? "atualizado" : "cadastrado"} com sucesso.`);
      // A listagem buscará os registros gravados no backend.
      voltarParaClientes();
    } catch (error) {
      console.error("Erro ao salvar cliente:", error);

      showError(
        error?.response?.data?.message ||
        `Não foi possível ${modoEdicao ? "atualizar" : "cadastrar"
        } o cliente. Verifique os dados e tente novamente.`,
      );
    } finally {
      setSalvando(false);
    }
  };

  const cadastrarCliente = async (event) => {
    event.preventDefault();

    if (salvando || consultando || confirmacaoEndereco) return;

    const encontrados = validarCliente(formulario);
    setErros(encontrados);

    if (Object.keys(encontrados).length > 0) {
      const primeiro = camposCliente.find(
        ([campo]) => encontrados[campo],
      );

      if (primeiro) {
        const [, id, etapaDoErro] = primeiro;

        setEtapa(etapaDoErro);
        setFocoErro({ id });
      }

      return;
    }

    // Guarda os dados que serão conferidos e, depois, salvos.
    const dados = { ...formulario };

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

    await salvarCliente(dados);
  };

  const revisarEndereco = () => {
    setConfirmacaoEndereco(null);
    setEtapa(2);
    setFocoErro({ id: "cep-cliente" });
  };

  const continuarSalvamento = () => {
    if (!confirmacaoEndereco || salvando) return;

    const dados = confirmacaoEndereco.dados;

    setConfirmacaoEndereco(null);
    salvarCliente(dados);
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
    <div className={styles.page}>
      <header className={styles.header}>
        <Logo />
        <h1>{modoEdicao ? "Editar Cliente" : "Cadastrar Cliente"}</h1>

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
          onSubmit={cadastrarCliente}
          onKeyDown={tratarTecladoFormulario}
          noValidate
        >
          <fieldset
            className={styles.formFields}
            disabled={salvando}
          >
            <section
              className={`${styles.card} ${styles.validationCard} ${etapa === 2 ? styles.addressCard : ""}`}
              aria-labelledby={etapa === 1 ? "titulo-informacoes" : "titulo-endereco"}
            >
              {etapa === 1 ? (
                <>
                  <h2 id="titulo-informacoes">Informações Gerais</h2>

                  <div className={styles.generalGrid}>
                    <div className={styles.column}>
                      <fieldset className={styles.customerType}>
                        <legend>Tipo de cliente</legend>
                        <label>
                          <input
                            type="radio"
                            name="tipo-cliente"
                            value="empresa"
                            checked={formulario.tipo === "empresa"}
                            onChange={atualizarCampo("tipo")}
                          />
                          Empresa
                        </label>
                        <label>
                          <input
                            type="radio"
                            name="tipo-cliente"
                            value="pessoa"
                            checked={formulario.tipo === "pessoa"}
                            onChange={atualizarCampo("tipo")}
                          />
                          Pessoa
                        </label>
                      </fieldset>

                      <div className={styles.requiredField}>
                        <Input
                          id="nome-cliente"
                          label="Nome:"
                          value={formulario.nome}
                          onChange={atualizarCampo("nome")}
                          placeholder="Digite o nome do cliente"
                          maxLength={100}
                          required
                          erro={erros.nome}
                        />
                      </div>
                      <Input
                        id="cnpj-cliente"
                        label={formulario.tipo === "pessoa" ? "CPF:" : "CNPJ:"}
                        value={formulario.cnpj}
                        onChange={atualizarCampo("cnpj")}
                        placeholder={
                          formulario.tipo === "pessoa"
                            ? "000.000.000-00"
                            : "00.000.000/0000-00"
                        }
                        inputMode={formulario.tipo === "pessoa" ? "numeric" : "text"}
                        erro={erros.cnpj}
                      />
                      <Input
                        id="telefone-cliente"
                        label="Telefone:"
                        type="tel"
                        value={formulario.telefone}
                        onChange={atualizarCampo("telefone")}
                        placeholder="Digite o telefone do cliente"
                        erro={erros.telefone}
                      />
                    </div>

                    <div className={`${styles.column} ${styles.rightColumn}`}>
                      <Input
                        id="email-cliente"
                        label="E-mail:"
                        type="email"
                        value={formulario.email}
                        onChange={atualizarCampo("email")}
                        placeholder="Digite o e-mail do cliente"
                        maxLength={100}
                        erro={erros.email}
                      />

                      <label className={styles.textareaField} htmlFor="observacoes-cliente">
                        <span>Observações:</span>
                        <textarea
                          id="observacoes-cliente"
                          value={formulario.observacoes}
                          onChange={atualizarCampo("observacoes")}
                          placeholder="Digite observações sobre o cliente"
                        />
                      </label>

                      <Input
                        id="contato-cliente"
                        label="Nome do Contato:"
                        value={formulario.nomeContato}
                        onChange={atualizarCampo("nomeContato")}
                        placeholder="Digite o nome do contato do cliente"
                        maxLength={150}
                        erro={erros.nomeContato}
                      />
                    </div>
                  </div>

                  <div className={styles.cardActionsRight}>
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
                  <h2 id="titulo-endereco">Endereço</h2>

                  <div className={styles.addressGrid}>
                    <div className={styles.column}>
                      <div className={styles.cepField}>
                        <Input
                          id="cep-cliente"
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
                          className={styles.cepButton}
                          onClick={preencherEnderecoPeloCep}
                          disabled={consultando || !cepValido(formulario.cep)}
                          aria-describedby={erroConsulta ? "consulta-cep-erro" : undefined}
                        >
                          {consultando ? "Consultando..." : "Preencher dados automaticamente"}
                        </button>

                        <div aria-live="polite">
                          {erroConsulta && (
                            <p id="consulta-cep-erro" className={styles.cepError}>
                              {erroConsulta}
                            </p>
                          )}
                        </div>
                      </div>
                      <Input
                        id="uf-cliente"
                        label="UF:"
                        value={formulario.uf}
                        onChange={atualizarCampo("uf")}
                        placeholder="Digite a UF do cliente"
                        erro={erros.uf}
                      />
                      <Input
                        id="cidade-cliente"
                        label="Cidade:"
                        value={formulario.cidade}
                        onChange={atualizarCampo("cidade")}
                        placeholder="Digite a cidade do cliente"
                        maxLength={100}
                      />
                      <Input
                        id="bairro-cliente"
                        label="Bairro:"
                        value={formulario.bairro}
                        onChange={atualizarCampo("bairro")}
                        placeholder="Digite o bairro do cliente"
                        erro={erros.bairro}
                        maxLength={100}
                      />
                    </div>

                    <div className={`${styles.column} ${styles.addressRightColumn}`}>
                      <Input
                        id="logradouro-cliente"
                        label="Logradouro:"
                        value={formulario.logradouro}
                        onChange={atualizarCampo("logradouro")}
                        placeholder="Digite o logradouro do cliente"
                        maxLength={150}
                        erro={erros.logradouro}
                      />
                      <Input
                        id="numero-cliente"
                        label="Número:"
                        value={formulario.numero}
                        onChange={atualizarCampo("numero")}
                        placeholder="Digite o número do cliente"
                        maxLength={20}
                        erro={erros.numero}
                      />
                      <Input
                        id="complemento-cliente"
                        label="Complemento:"
                        value={formulario.complemento}
                        onChange={atualizarCampo("complemento")}
                        placeholder="Digite o complemento do cliente"
                        maxLength={100}
                        erro={erros.complemento}
                      />
                    </div>
                  </div>

                  <div className={styles.cardActionsLeft}>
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

            <footer className={styles.footerActions}>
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

export default CadastrarCliente;