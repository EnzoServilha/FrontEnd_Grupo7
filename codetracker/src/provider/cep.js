import { somenteDigitos } from "../utils/masks";
import { cepValido } from "../utils/validations";

export async function consultarCep(cep, { signal } = {}) {
  if (!cepValido(cep)) {
    throw new Error("Informe um CEP com 8 números.");
  }

  const numeros = somenteDigitos(cep);

  const resposta = await fetch(
    `https://viacep.com.br/ws/${numeros}/json/`,
    {
      signal,
      credentials: "omit",
    },
  );

  if (!resposta.ok) {
    throw new Error("Não foi possível consultar o CEP.");
  }

  const dados = await resposta.json();

  if (dados.erro) {
    throw new Error("CEP não encontrado. Confira os números informados.");
  }

  return {
    logradouro: dados.logradouro || "",
    bairro: dados.bairro || "",
    cidade: dados.localidade || "",
    uf: dados.uf || "",
  };
}