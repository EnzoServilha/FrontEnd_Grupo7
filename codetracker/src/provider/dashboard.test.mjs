import { test } from "node:test";
import assert from "node:assert/strict";
import { calcularKpisNoIntervalo, criarIntervaloMensal, validarIntervalo } from "./dashboard.js";

const inicio = "2026-11-23T08:00";
const fim = "2026-11-23T18:00";
const cotacao = (id, dataMovimentacao, status = "PENDENTE") => ({
  id, dataMovimentacao, status: { nome: status },
});

test("atalhos incluem o mês atual e começam no primeiro dia, no horário local", () => {
  const agora = new Date(2026, 10, 23, 18, 33, 37);
  for (const [meses, inicioEsperado] of [
    [1, "2026-11-01T00:00"], [3, "2026-09-01T00:00"], [6, "2026-06-01T00:00"],
  ]) {
    assert.deepEqual(criarIntervaloMensal(meses, agora), {
      inicio: inicioEsperado, fim: "2026-11-23T18:33",
    });
  }
});

test("atalhos atravessam anos e não transbordam no dia 31 ou em fevereiro bissexto", () => {
  assert.deepEqual(criarIntervaloMensal(3, new Date(2026, 0, 31, 9, 5)), {
    inicio: "2025-11-01T00:00", fim: "2026-01-31T09:05",
  });
  assert.deepEqual(criarIntervaloMensal(6, new Date(2024, 1, 29, 0, 0)), {
    inicio: "2023-09-01T00:00", fim: "2024-02-29T00:00",
  });
});

test("intervalos rápidos alteram a população considerada pelas três KPIs", () => {
  const agora = new Date(2026, 10, 23, 18, 33);
  const lista = [
    cotacao(1, "2026-11-10T10:00", "CONCLUIDA_TOTALMENTE"),
    cotacao(2, "2026-09-01T00:00", "CONCLUIDA_PARCIALMENTE"),
    cotacao(3, "2026-06-01T00:00"),
    cotacao(4, "2026-05-31T23:59:59"),
  ];
  for (const [meses, total, convertidas] of [[1, 1, 1], [3, 2, 2], [6, 3, 2]]) {
    const { inicio, fim } = criarIntervaloMensal(meses, agora);
    const resultado = calcularKpisNoIntervalo(
      lista, [{ movimentacaoOriginalId: 1 }, { movimentacaoOriginalId: 2 }], inicio, fim,
    );
    assert.equal(resultado.totalCotacoes, total);
    assert.equal(resultado.porcentagemViraramPedidos, convertidas / total * 100);
    assert.equal(resultado.porcentagemConcluidasTotalmente, 1 / total * 100);
    assert.equal(resultado.porcentagemConcluidasParcial, meses === 1 ? 0 : 1 / total * 100);
  }
});

test("filtra datas e horas, incluindo os limites e todo o minuto final", () => {
  const resultado = calcularKpisNoIntervalo([
    cotacao(1, "2026-11-23T07:59:59"),
    cotacao(2, "2026-11-23T08:00:00", "CONCLUIDA_TOTALMENTE"),
    cotacao(3, "2026-11-23T18:00:59.999", "CONCLUIDA_PARCIALMENTE"),
    cotacao(4, "2026-11-23T12:00:00"),
    cotacao(5, "2026-11-23T18:01:00"),
    cotacao(6, "2026-11-22T12:00:00"),
  ], [
    { movimentacaoOriginalId: "2" },
    { movimentacaoOriginalId: 2 },
    { movimentacaoOriginalId: 3 },
    { movimentacaoOriginalId: 6 },
  ], inicio, fim);
  assert.equal(resultado.totalCotacoes, 3);
  assert.equal(resultado.totalCotacoesViraramPedidos, 2);
  assert.equal(resultado.totalCotacoesConcluidasTotalmente, 1);
  assert.equal(resultado.totalCotacoesConcluidasParcial, 1);
  assert.equal(resultado.porcentagemViraramPedidos, 2 / 3 * 100);
  assert.equal(resultado.porcentagemConcluidasTotalmente, 1 / 3 * 100);
  assert.equal(resultado.porcentagemConcluidasParcial, 1 / 3 * 100);
});

test("intervalo sem cotações não produz NaN ou infinito", () => {
  const resultado = calcularKpisNoIntervalo([], [], inicio, fim);
  assert.ok(Object.values(resultado).every((valor) => valor === 0));
});

test("aceita intervalos entre dias e timestamps com fuso horário", () => {
  const data = new Date("2026-11-23T09:00:00").toISOString();
  const resultado = calcularKpisNoIntervalo(
    [cotacao(1, data)], [], "2026-11-22T23:00", "2026-11-24T01:00",
  );
  assert.equal(resultado.totalCotacoes, 1);
});

test("valida datas obrigatórias, inválidas e invertidas; permite mesmo minuto", () => {
  assert.ok(validarIntervalo("", fim));
  assert.ok(validarIntervalo(inicio, ""));
  assert.ok(validarIntervalo("inválida", fim));
  assert.ok(validarIntervalo(fim, inicio));
  assert.equal(validarIntervalo(inicio, inicio), "");
  assert.throws(() => calcularKpisNoIntervalo([], [], fim, inicio), /posterior/);
});

test("expõe respostas incompatíveis e cotações sem horário em vez de zerar KPIs", () => {
  assert.throws(() => calcularKpisNoIntervalo({}, [], inicio, fim), /Formato inválido/);
  assert.throws(() => calcularKpisNoIntervalo(
    [cotacao(1, "2026-11-23")], [], inicio, fim,
  ), /data e horário/);
  assert.throws(() => calcularKpisNoIntervalo(
    [cotacao(1, "inválidaT08:00")], [], inicio, fim,
  ), /data de criação inválida/);
});
