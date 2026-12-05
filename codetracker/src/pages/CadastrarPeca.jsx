import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { api } from "../provider/api";
import { voltarComFallback } from "../utils/navigation";
import Button from "../components/Button";
import Input from "../components/Input";
import Logo from "../components/Logo";
import ProgressoCadastro from "../components/ProgressoCadastro";
import { useFeedback } from "../components/FeedbackProvider";
import AssociarCodigoForm, { montarPayloadCodigo } from "../components/AssociarCodigoForm";
import AssimilarPecasForm from "../components/AssimilarPecasForm";
import baseStyles from "./CadastrarCliente.module.css";
import styles from "./CadastrarPeca.module.css";
import { tratarTecladoFormulario } from "../utils/formulario";
import HelpButton from "../helpfeat/HelpButton";

const formularioInicial = {
  ano: "",
  marca: "",
  codigoInterno: "",
  localizacao: "",
  ncm: "",
  inscricaoNacional: "",
  descricao: "",
};

const normalizarItemEdicao = (item) => {
  if (!item || typeof item !== "object") return null;

  const codigosAssociados = Array.isArray(item.codigosAssociados)
    ? item.codigosAssociados.map((codigo) => {
      const cliente = codigo?.cliente;
      const fornecedor = codigo?.fornecedor;
      const nomeEmpresa =
        cliente?.nome ??
        cliente?.razaoSocial ??
        fornecedor?.razaoSocial ??
        fornecedor?.nome ??
        "Contato";
      const nomeContato =
        cliente?.nomeContato ??
        cliente?.contato ??
        fornecedor?.nomeContato ??
        fornecedor?.contato ??
        "Sem contato";

      return {
        id: codigo?.id ?? Date.now() + Math.random(),
        dbId: codigo?.id ?? null,
        codigo: codigo?.codigo ?? "",
        contato: `${nomeEmpresa} • ${nomeContato}`,
      };
    })
    : [];

  const pecasAssimiladas = Array.isArray(item.itensSimilares)
    ? item.itensSimilares.map((peca) => ({
      id: peca?.id ?? null,
      codigo: peca?.codigoInterno ?? peca?.codigo ?? "",
    }))
    : [];

  return {
    formulario: {
      ano: item.ano ?? "",
      marca: item.marca ?? "",
      codigoInterno: item.codigoInterno ?? "",
      localizacao: item.localizacao ?? "",
      ncm: item.ncm ?? "",
      inscricaoNacional: item.inscricaoNacional ?? "",
      descricao: item.descricao ?? "",
    },
    codigosAssociados,
    pecasAssimiladas,
  };
};

const camposPeca = [
  ["ano", "ano-peca", 1],
  ["marca", "marca-peca", 1],
  ["codigoInterno", "codigo-interno-peca", 1],
  ["ncm", "ncm-peca", 1],
  ["inscricaoNacional", "inscricao-nacional-peca", 1],
  ["localizacao", "localizacao-peca", 1],
];

function validarPeca(dados) {
  const erros = {};
  const ano = String(dados.ano ?? "").trim();
  const codigo = String(dados.codigoInterno ?? "").trim();
  const marca = String(dados.marca ?? "").trim();
  const localizacao = String(dados.localizacao ?? "").trim();

  if (!codigo) {
    erros.codigoInterno = "Informe o código interno da peça.";
  } else if (codigo.length > 50) {
    erros.codigoInterno =
      "O código interno deve ter até 50 caracteres.";
  }
  if (marca.length > 50) {
    erros.marca = "A marca deve ter até 50 caracteres.";
  }
  if (localizacao.length > 100) {
    erros.localizacao =
      "A localização deve ter até 100 caracteres.";
  }
  if (String(dados.ncm ?? "").length > 20) {
    erros.ncm = "O NCM deve ter até 20 caracteres.";
  }
  if (String(dados.inscricaoNacional ?? "").length > 20) {
    erros.inscricaoNacional =
      "A inscrição nacional deve ter até 20 caracteres.";
  }
  if (ano && !/^[1-9]\d{3}$/.test(ano)) {
    erros.ano =
      "Informe um ano com quatro dígitos ou deixe o campo vazio.";
  }

  return erros;
}

function CadastrarPeca() {
  const navigate = useNavigate();
  const location = useLocation();
  const { showError, showSuccess } = useFeedback();
  const itemId = Number(
    location.state?.item?.id ??
    location.state?.id ??
    new URLSearchParams(location.search).get("id"),
  );
  const itemIdEdicao = Number.isInteger(itemId) && itemId > 0 ? itemId : null;
  const modoEdicao = itemIdEdicao !== null;
  const [etapa, setEtapa] = useState(1);
  const [formulario, setFormulario] = useState(formularioInicial);
  const [marcasDisponiveis, setMarcasDisponiveis] = useState([]);
  const [marcaAberta, setMarcaAberta] = useState(false);
  const [marcaIndiceAtivo, setMarcaIndiceAtivo] = useState(0);
  const [codigosAssociados, setCodigosAssociados] = useState([]);
  const [pecasAssimiladas, setPecasAssimiladas] = useState([]);
  const [dataCadastroOriginal, setDataCadastroOriginal] = useState(null);
  const [estadoCodigo, setEstadoCodigo] = useState({
    codigo: "",
    contato: null,
    busca: "",
  });
  const [erros, setErros] = useState({});
  const [focoErro, setFocoErro] = useState(null);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (!focoErro) return;

    document.getElementById(focoErro.id)?.focus();
  }, [focoErro, etapa]);

  useEffect(() => {
    let cancelado = false;

    const carregarMarcas = async () => {
      try {
        const resposta = await api.get(
          "/marcas/administracao?ativo=todos",
        );

        const marcas = Array.isArray(resposta.data)
          ? resposta.data
          : [];

        if (!cancelado) {
          setMarcasDisponiveis(
            marcas.filter((marca) => marca.ativo !== false),
          );
        }
      } catch (error) {
        console.error("Erro ao carregar sugestões de marcas:", error);
      }
    };

    carregarMarcas();

    return () => {
      cancelado = true;
    };
  }, []);

  useEffect(() => {
    const rascunho = location.state?.rascunhoPeca;

    if (rascunho) {
      setEtapa(rascunho.etapa);
      setFormulario(rascunho.formulario);
      setCodigosAssociados(rascunho.codigosAssociados);
      setPecasAssimiladas(rascunho.pecasAssimiladas);
      setDataCadastroOriginal(rascunho.dataCadastroOriginal);
      setEstadoCodigo(rascunho.estadoCodigo);

      return undefined;
    }

    if (!modoEdicao) {
      setFormulario(formularioInicial);
      setCodigosAssociados([]);
      setPecasAssimiladas([]);
      setDataCadastroOriginal(null);
      return undefined;
    }

    let cancelado = false;

    const carregarItemEdicao = async () => {
      try {
        const resposta = await api.get(`/itens/${itemIdEdicao}`);
        const item = resposta?.data ?? null;
        const dadosEdicao = normalizarItemEdicao(item);

        if (!dadosEdicao || cancelado) return;

        setFormulario(dadosEdicao.formulario);
        setCodigosAssociados(dadosEdicao.codigosAssociados);
        setPecasAssimiladas(dadosEdicao.pecasAssimiladas);
        setDataCadastroOriginal(item?.dataCadastro ?? null);
      } catch (error) {
        console.error("Erro ao carregar peça para edição:", error);
        if (!cancelado) {
          showError("Não foi possível carregar os dados da peça para edição.");
        }
      }
    };

    carregarItemEdicao();
    return () => {
      cancelado = true;
    };
  }, [location.key, location.state, itemIdEdicao, modoEdicao, showError]);

  const atualizarCampo = (campo) => (event) => {
    let valor = event.target.value;

    if (campo === "ano") {
      valor = valor.replace(/\D/g, "").slice(0, 4);
    }

    const proximoFormulario = {
      ...formulario,
      [campo]: valor,
    };
    setFormulario(proximoFormulario);

    setErros((atuais) => {
      if (!atuais[campo]) return atuais;

      const novos = { ...atuais };
      const verificacao = validarPeca(proximoFormulario);

      if (verificacao[campo]) {
        novos[campo] = verificacao[campo];
      } else {
        delete novos[campo];
      }

      return novos;
    });
  };

  // Cria o código no back já na hora; o vínculo com a peça vai no salvar.
  // Devolve um texto de erro (mostrado no formulário) ou nada em caso de sucesso.
  const adicionarCodigo = async ({ codigo, contato }) => {
    if (codigosAssociados.some((item) => item.codigo === codigo)) {
      return "Esse código já foi adicionado.";
    }

    const resposta = await api.post("/codigos-associados", montarPayloadCodigo(codigo, contato));
    const codigoCriado = resposta.data;

    setCodigosAssociados((itensAtuais) => [
      ...itensAtuais,
      {
        id: codigoCriado?.id || Date.now(),
        dbId: codigoCriado?.id,
        codigo: codigoCriado?.codigo || codigo,
        contato: contato.label,
      },
    ]);

    return undefined;
  };

  const removerCodigo = (id) =>
    setCodigosAssociados((itensAtuais) => itensAtuais.filter((item) => item.id !== id));

  const adicionarPeca = (peca) =>
    setPecasAssimiladas((itensAtuais) =>
      itensAtuais.some((item) => item.id === peca.id)
        ? itensAtuais
        : [...itensAtuais, { id: peca.id, codigo: peca.codigoInterno }],
    );

  const removerPeca = (id) =>
    setPecasAssimiladas((itensAtuais) => itensAtuais.filter((item) => item.id !== id));

  const cadastrarContato = (tipo) => {
    const rascunhoPeca = {
      etapa,
      formulario: { ...formulario },
      codigosAssociados: [...codigosAssociados],
      pecasAssimiladas: [...pecasAssimiladas],
      dataCadastroOriginal,
      estadoCodigo: { ...estadoCodigo },
    };

    navigate(
      tipo === "cliente"
        ? "/cadastrarCliente"
        : "/cadastrarFornecedor",
      {
        state: {
          retornoPeca: {
            destino: location.pathname + location.search,
            estado: {
              ...location.state,
              rascunhoPeca,
            },
          },
        },
      },
    );
  };

  const cadastrarPeca = async (event) => {
    event.preventDefault();

    if (salvando) return;

    const encontrados = validarPeca(formulario);
    setErros(encontrados);

    if (Object.keys(encontrados).length > 0) {
      const primeiro = camposPeca.find(
        ([campo]) => encontrados[campo],
      );

      if (primeiro) {
        const [, id, etapaDoErro] = primeiro;

        setEtapa(etapaDoErro);
        setFocoErro({ id });
      }

      return;
    }

    const payload = {
      codigoInterno: formulario.codigoInterno.trim(),
      marca: formulario.marca.trim() || null,
      ano:
        String(formulario.ano ?? "").trim() === ""
          ? null
          : Number(formulario.ano),
      descricao: formulario.descricao.trim() || null,
      localizacao: formulario.localizacao.trim() || null,
      ncm: formulario.ncm.trim() || null,
      inscricaoNacional: formulario.inscricaoNacional.trim() || null,
      dataCadastro: dataCadastroOriginal ?? new Date().toISOString(),
      codigosAssociadosIds: [...new Set(
        codigosAssociados
          .map((item) => item.dbId ?? item.id)
          .filter((id) => id != null),
      )],
      itensSimilaresIds: [...new Set(
        pecasAssimiladas
          .map((item) => item.id)
          .filter((id) => id != null),
      )],
    };

    setSalvando(true);

    try {
      if (modoEdicao && itemIdEdicao) {
        await api.put(`/itens/${itemIdEdicao}`, payload);
      } else {
        await api.post("/itens", payload);
      }
      showSuccess(`Peça ${modoEdicao ? "atualizada" : "cadastrada"} com sucesso.`);
      navigate("/pecas", { replace: true });
    } catch (error) {
      console.error("Erro ao cadastrar peça:", error);
      const mensagem =
        error?.response?.data?.message ||
        error?.response?.data?.error ||
        "Não foi possível salvar a peça com os códigos e itens relacionados.";

      showError(mensagem);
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
      label: "Códigos Associados",
      color: etapa === 2 ? "#0056cb" : etapa > 2 ? "#60a5fa" : "#e2e8f0",
      textColor: etapa >= 2 ? "#ffffff" : "#64748b",
    },
    {
      label: "Assimilar Peças",
      color: etapa === 3 ? "#0056cb" : "#e2e8f0",
      textColor: etapa === 3 ? "#ffffff" : "#64748b",
    },
  ];

  const marcasFiltradas = marcasDisponiveis
    .filter((marca) =>
      String(marca?.nome ?? "")
        .toLocaleLowerCase("pt-BR")
        .includes(formulario.marca.trim().toLocaleLowerCase("pt-BR")),
    )
    .slice(0, 8);

  const selecionarMarca = (marca) => {
    setFormulario((anterior) => ({ ...anterior, marca: marca.nome }));
    setErros((anterior) => ({ ...anterior, marca: "" }));
    setMarcaAberta(false);
  };

  return (
    <div className={baseStyles.page}>
      <header className={`${baseStyles.header} ${styles.header}`}>
        <Logo />
        <h1>{modoEdicao ? "Editar Peça" : "Cadastrar Peça"}</h1>

        <div className={styles.helpAction}>
          <HelpButton />
        </div>
      </header>

      <main className={baseStyles.content}>
        <div
          className={`${baseStyles.progressWrapper} ${styles.progressWrapper}`}
        >
          <ProgressoCadastro
            passos={passos}
            etapaAtual={etapa}
            onEtapaChange={setEtapa}
            lineColor={
              etapa === 1
                ? "#e2e8f0"
                : etapa === 2
                  ? "linear-gradient(to right, #60a5fa 0 50%, #e2e8f0 50% 100%)"
                  : "#60a5fa"
            }
            desabilitado={salvando}
          />
        </div>

        <form
          className={baseStyles.form}
          onSubmit={cadastrarPeca}
          onKeyDown={tratarTecladoFormulario}
          noValidate
        >
          <fieldset
            className={baseStyles.formFields}
            disabled={salvando}
          >
            <section
              className={`${baseStyles.card} ${styles.card} ${styles.validationCard
                } ${etapa > 1 ? styles.listCard : ""}`}
              aria-labelledby={`titulo-etapa-${etapa}`}
            >
              {etapa === 1 && (
                <>
                  <h2 id="titulo-etapa-1">Informações Gerais</h2>

                  <div className={styles.generalGrid}>
                    <div className={baseStyles.column}>
                      <Input
                        id="ano-peca"
                        label="Ano:"
                        value={formulario.ano}
                        onChange={atualizarCampo("ano")}
                        placeholder="Digite o ano de fabricação da peça"
                        inputMode="numeric"
                        maxLength={4}
                        erro={erros.ano}
                      />
                      <div className={styles.brandSearch}>
                        <Input
                          id="marca-peca"
                          label="Marca:"
                          value={formulario.marca}
                          placeholder="Selecione ou digite uma marca"
                          maxLength={50}
                          erro={erros.marca}
                          autoComplete="off"
                          role="combobox"
                          aria-autocomplete="list"
                          aria-expanded={marcaAberta}
                          aria-controls="sugestoes-marcas-peca"
                          aria-activedescendant={
                            marcaAberta && marcasFiltradas[marcaIndiceAtivo]
                              ? `marca-opcao-${marcasFiltradas[marcaIndiceAtivo].id ?? marcaIndiceAtivo}`
                              : undefined
                          }
                          onChange={(event) => {
                            atualizarCampo("marca")(event);
                            setMarcaAberta(true);
                            setMarcaIndiceAtivo(0);
                          }}
                          onKeyDown={(event) => {
                            if (event.key === "ArrowDown" && marcasFiltradas.length > 0) {
                              event.preventDefault();
                              setMarcaIndiceAtivo((indice) =>
                                Math.min(indice + 1, marcasFiltradas.length - 1),
                              );
                            } else if (event.key === "ArrowUp" && marcasFiltradas.length > 0) {
                              event.preventDefault();
                              setMarcaIndiceAtivo((indice) => Math.max(indice - 1, 0));
                            } else if (
                              event.key === "Enter" &&
                              marcaAberta &&
                              marcasFiltradas[marcaIndiceAtivo]
                            ) {
                              event.preventDefault();
                              selecionarMarca(marcasFiltradas[marcaIndiceAtivo]);
                            } else if (event.key === "Escape") {
                              setMarcaAberta(false);
                            }
                          }}
                          onFocus={() => {
                            setMarcaAberta(true);
                            setMarcaIndiceAtivo(0);
                          }}
                          onBlur={() => setMarcaAberta(false)}
                        />
                        {marcaAberta && (
                          <div
                            id="sugestoes-marcas-peca"
                            className={styles.brandSuggestions}
                            role="listbox"
                          >
                            {marcasFiltradas.map((marca, index) => (
                                <button
                                  id={`marca-opcao-${marca.id ?? index}`}
                                  key={marca.id ?? marca.nome}
                                  type="button"
                                  className={styles.brandSuggestion}
                                  title={marca.nome}
                                  role="option"
                                  aria-selected={index === marcaIndiceAtivo}
                                  onMouseDown={(event) => event.preventDefault()}
                                  onMouseEnter={() => setMarcaIndiceAtivo(index)}
                                  onClick={() => selecionarMarca(marca)}
                                >
                                  {marca.nome}
                                </button>
                              ))}
                          </div>
                        )}
                      </div>
                      <div className={styles.requiredField}>
                        <Input
                          id="codigo-interno-peca"
                          label="Código interno:"
                          value={formulario.codigoInterno}
                          onChange={atualizarCampo("codigoInterno")}
                          placeholder="Código de identificação da peça"
                          maxLength={50}
                          required
                          erro={erros.codigoInterno}
                        />
                      </div>
                    </div>

                    <div className={baseStyles.column}>
                      <Input
                        id="ncm-peca"
                        label="NCM:"
                        value={formulario.ncm}
                        onChange={atualizarCampo("ncm")}
                        placeholder="Digite o NCM"
                        maxLength={20}
                        erro={erros.ncm}
                      />
                      <Input
                        id="inscricao-nacional-peca"
                        label="Inscrição Nacional:"
                        value={formulario.inscricaoNacional}
                        onChange={atualizarCampo("inscricaoNacional")}
                        placeholder="Digite a inscrição nacional"
                        maxLength={20}
                        erro={erros.inscricaoNacional}
                      />
                      <Input
                        id="localizacao-peca"
                        label="Localização:"
                        value={formulario.localizacao}
                        onChange={atualizarCampo("localizacao")}
                        placeholder="Localização no estoque"
                        maxLength={100}
                        erro={erros.localizacao}
                      />
                      <label
                        className={baseStyles.textareaField}
                        htmlFor="descricao-peca"
                      >
                        <span>Descrição:</span>
                        <textarea
                          id="descricao-peca"
                          value={formulario.descricao}
                          onChange={atualizarCampo("descricao")}
                          placeholder="Digite a descrição da peça"
                        />
                      </label>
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
              )}

              {etapa === 2 && (
                <>
                  <h2 id="titulo-etapa-2">Códigos Associados</h2>

                  <AssociarCodigoForm
                    itens={codigosAssociados}
                    codigoInicial={estadoCodigo.codigo}
                    contatoInicial={estadoCodigo.contato}
                    buscaInicial={estadoCodigo.busca}
                    onEstadoChange={setEstadoCodigo}
                    onAdicionar={adicionarCodigo}
                    onRemover={removerCodigo}
                    onCadastrarContato={cadastrarContato}
                  />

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
                  <div
                    className={`${baseStyles.cardActionsRight} ${styles.cardAction}`}
                  >
                    <Button
                      type="button"
                      estilo="editar"
                      onClick={() => setEtapa(3)}
                    >
                      Próximo
                    </Button>
                  </div>
                </>
              )}

              {etapa === 3 && (
                <>
                  <h2 id="titulo-etapa-3">Assimilar Peças</h2>

                  <AssimilarPecasForm
                    itens={pecasAssimiladas}
                    idsExcluidos={[itemIdEdicao, ...pecasAssimiladas.map((peca) => peca.id)]}
                    onAdicionar={adicionarPeca}
                    onRemover={removerPeca}
                  />

                  <div
                    className={`${baseStyles.cardActionsLeft} ${styles.cardAction}`}
                  >
                    <Button
                      type="button"
                      estilo="editar"
                      onClick={() => setEtapa(2)}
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
              <Button type="button" estilo="editar" onClick={() => voltarComFallback(navigate, "/pecas")}>
                Cancelar
              </Button>
              <Button type="submit" disabled={salvando}>
                {salvando
                  ? "Salvando..."
                  : modoEdicao
                    ? "Salvar"
                    : "Cadastrar"}
              </Button>
            </footer>
          </fieldset>
        </form>

      </main>
    </div>
  );
}

export default CadastrarPeca;