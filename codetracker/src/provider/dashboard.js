export function criarIntervaloMensal(meses, agora = new Date()) {
  if (![1, 3, 6].includes(meses) || !Number.isFinite(agora.getTime())) {
    throw new Error("Não foi possível criar o intervalo mensal: meses ou data inválidos.");
  }
  const inicio = new Date(agora.getFullYear(), agora.getMonth() - meses + 1, 1);
  const formatarLocal = (data) => {
    const doisDigitos = (valor) => String(valor).padStart(2, "0");
    return `${data.getFullYear()}-${doisDigitos(data.getMonth() + 1)}-${doisDigitos(data.getDate())}T${doisDigitos(data.getHours())}:${doisDigitos(data.getMinutes())}`;
  };
  return { inicio: formatarLocal(inicio), fim: formatarLocal(agora) };
}

export function validarIntervalo(inicio, fim) {
  if (!inicio || !fim) return "Informe a data e hora inicial e final.";
  if (!Number.isFinite(new Date(inicio).getTime()) || !Number.isFinite(new Date(fim).getTime())) {
    return "Informe datas e horários válidos.";
  }
  if (new Date(inicio) > new Date(fim)) {
    return "A data e hora final deve ser igual ou posterior à inicial.";
  }
  return "";
}

const nomeNormalizado = (valor) =>
  String(valor?.nome ?? valor ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

export function calcularKpisNoIntervalo(cotacoes, saidas, inicio, fim) {
  const erro = validarIntervalo(inicio, fim);
  if (erro) throw new Error(erro);
  if (!Array.isArray(cotacoes) || !Array.isArray(saidas)) {
    throw new Error("Formato inválido das movimentações para filtrar as KPIs.");
  }

  const inicioMs = new Date(inicio).getTime();
  // Os campos têm precisão de minuto: inclui todos os segundos do minuto final.
  const fimMs = new Date(fim).getTime() + 59999;
  const filtradas = cotacoes.filter((cotacao) => {
    const data = cotacao.dataMovimentacao;
    if (typeof data !== "string" || !/[T ]\d{2}:\d{2}/.test(data)) {
      throw new Error("As cotações precisam conter data e horário de criação para aplicar este filtro.");
    }
    const instante = new Date(data).getTime();
    if (!Number.isFinite(instante)) {
      throw new Error("Uma cotação contém data de criação inválida.");
    }
    return instante >= inicioMs && instante <= fimMs;
  });
  const convertidas = new Set(
    saidas
      .filter((saida) => saida.movimentacaoOriginalId != null)
      .map((saida) => String(saida.movimentacaoOriginalId)),
  );
  const totalCotacoes = filtradas.length;
  const totalCotacoesViraramPedidos = filtradas.filter((cotacao) =>
    convertidas.has(String(cotacao.id)),
  ).length;
  const concluidas = filtradas.filter((cotacao) =>
    nomeNormalizado(cotacao.status).includes("conclu"),
  );
  const totalCotacoesConcluidasParcial = concluidas.filter((cotacao) =>
    nomeNormalizado(cotacao.status).includes("parcial"),
  ).length;
  const totalCotacoesConcluidasTotalmente = concluidas.length - totalCotacoesConcluidasParcial;
  const percentual = (total) => totalCotacoes ? total / totalCotacoes * 100 : 0;

  return {
    totalCotacoes,
    totalCotacoesViraramPedidos,
    totalCotacoesConcluidasTotalmente,
    totalCotacoesConcluidasParcial,
    porcentagemViraramPedidos: percentual(totalCotacoesViraramPedidos),
    porcentagemConcluidasTotalmente: percentual(totalCotacoesConcluidasTotalmente),
    porcentagemConcluidasParcial: percentual(totalCotacoesConcluidasParcial),
  };
}
