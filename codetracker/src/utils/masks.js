// Mantém somente os números de um valor.
export function somenteDigitos(valor) {
  return String(valor ?? "").replace(/\D/g, "");
}

// Exemplo: 04795000 → 04795-000
export function mascaraCep(valor) {
  const numeros = somenteDigitos(valor).slice(0, 8);

  if (numeros.length <= 5) return numeros;

  return `${numeros.slice(0, 5)}-${numeros.slice(5)}`;
}

// Exemplos:
// 1133334444  → (11) 3333-4444
// 11999998888 → (11) 99999-8888
// quero que se o numero for "grande o suficiente", que ele adicione o '+' e adapte os parenteses conforme a demanda é dificil? é muito varivavel os telefones internacionais? se for a gente nem mexe agora e eu valido com meus colegas antes
export function mascaraTelefone(valor) {
  const numeros = somenteDigitos(valor).slice(0, 11);

  if (!numeros) return "";

  if (numeros.length <= 2) return `(${numeros}`;

  const ddd = numeros.slice(0, 2);
  const telefone = numeros.slice(2);
  const tamanhoPrefixo = numeros.length === 11 ? 5 : 4;

  if (telefone.length <= tamanhoPrefixo) {
    return `(${ddd}) ${telefone}`;
  }

  return (
    `(${ddd}) ${telefone.slice(0, tamanhoPrefixo)}` +
    `-${telefone.slice(tamanhoPrefixo)}`
  );
}

// Exemplo: 12345678900 → 123.456.789-00
export function mascaraCpf(valor) {
  const numeros = somenteDigitos(valor).slice(0, 11);

  return numeros
    .replace(/^(\d{3})(\d)/, "$1.$2")
    .replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/(\d{3})\.(\d{3})\.(\d{3})(\d)/, "$1.$2.$3-$4");
}

// Aceita números e letras nas primeiras 12 posições.
// As duas últimas posições são os dígitos verificadores.
export function mascaraCnpj(valor) {
  const caracteres = String(valor ?? "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");

  const base = caracteres.slice(0, 12);
  const verificadores = caracteres.slice(12).replace(/\D/g, "").slice(0, 2);
  const documento = base + verificadores;

  let resultado = documento.slice(0, 2);

  if (documento.length > 2) {
    resultado += `.${documento.slice(2, 5)}`;
  }
  if (documento.length > 5) {
    resultado += `.${documento.slice(5, 8)}`;
  }
  if (documento.length > 8) {
    resultado += `/${documento.slice(8, 12)}`;
  }
  if (documento.length > 12) {
    resultado += `-${documento.slice(12, 14)}`;
  }

  return resultado;
}

export function mascaraDinheiro(valor) {
  const digitos = String(valor ?? "").replace(/\D/g, "");

  if (!digitos) return "";

  const centavos = digitos
    .replace(/^0+/, "")
    .padStart(3, "0");

  const inteiro = centavos
    .slice(0, -2)
    .replace(/\B(?=(\d{3})+(?!\d))/g, ".");

  return `${inteiro},${centavos.slice(-2)}`;
}

// Valores do backend já estão em reais, não em centavos.
export function dinheiroParaInput(valor) {
  if (valor === null || valor === undefined || valor === "") {
    return "";
  }

  return mascaraDinheiro(Number(valor).toFixed(2));
}