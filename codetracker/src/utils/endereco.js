const camposConferenciaEndereco = [
  ["logradouro", "Logradouro"],
  ["bairro", "Bairro"],
  ["cidade", "Cidade"],
  ["uf", "UF"],
];

function normalizarEndereco(valor) {
  return String(valor ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

export function compararEndereco(informado, encontrado) {
  return camposConferenciaEndereco
    .filter(([campo]) => String(encontrado[campo] ?? "").trim())
    .filter(
      ([campo]) =>
        normalizarEndereco(informado[campo]) !==
        normalizarEndereco(encontrado[campo]),
    )
    .map(([campo, label]) => ({
      campo,
      label,
      informado: informado[campo],
      encontrado: encontrado[campo],
    }));
}