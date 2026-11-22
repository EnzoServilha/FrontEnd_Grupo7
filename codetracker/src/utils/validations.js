export function emailValido(valor) {
  const email = String(valor ?? "").trim();

  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function cepValido(valor) {
  return /^\d{5}-?\d{3}$/.test(String(valor ?? "").trim());
}

export function telefoneValido(valor) {
  const telefone = String(valor ?? "").trim();

  if (!/^[\d()\s-]+$/.test(telefone)) return false;

  const numeros = telefone.replace(/\D/g, "");

  // Telefone brasileiro com DDD: 10 ou 11 números.
  return /^[1-9]{2}\d{8,9}$/.test(numeros);
}

export function cpfValido(valor) {
  const cpf = String(valor ?? "")
    .trim()
    .replace(/[.\s-]/g, "");

  // Rejeita tamanho incorreto e sequências como 11111111111.
  if (!/^\d{11}$/.test(cpf) || /^(\d)\1{10}$/.test(cpf)) {
    return false;
  }

  function calcularDigito(base) {
    let soma = 0;

    for (let i = 0; i < base.length; i++) {
      soma += Number(base[i]) * (base.length + 1 - i);
    }

    const resto = soma % 11;
    return resto < 2 ? 0 : 11 - resto;
  }

  const primeiro = calcularDigito(cpf.slice(0, 9));
  const segundo = calcularDigito(cpf.slice(0, 10));

  return (
    primeiro === Number(cpf[9]) &&
    segundo === Number(cpf[10])
  );
}

export function cnpjValido(valor) {
  const cnpj = String(valor ?? "")
    .trim()
    .toUpperCase()
    .replace(/[.\/\s-]/g, "");

  // Aceita CNPJ numérico e alfanumérico.
  // Os dois últimos caracteres precisam ser números.
  if (
    !/^[A-Z0-9]{12}\d{2}$/.test(cnpj) ||
    /^(\d)\1{13}$/.test(cnpj)
  ) {
    return false;
  }

  function calcularDigito(base) {
    let soma = 0;
    let peso = 2;

    for (let i = base.length - 1; i >= 0; i--) {
      soma += (base.charCodeAt(i) - 48) * peso;
      peso = peso === 9 ? 2 : peso + 1;
    }

    const resto = soma % 11;
    return resto < 2 ? 0 : 11 - resto;
  }

  const primeiro = calcularDigito(cnpj.slice(0, 12));
  const segundo = calcularDigito(cnpj.slice(0, 13));

  return (
    primeiro === Number(cnpj[12]) &&
    segundo === Number(cnpj[13])
  );
}