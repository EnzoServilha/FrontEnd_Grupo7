import styles from "./Table.module.css";
import { useEffect, useRef, useState } from "react";

function formatarData(data) {
  if (!data || !data.includes("/")) return data;
  const partes = data.split("/");
  return `${partes[2]}-${partes[1]}-${partes[0]}`;
}

// Converte o texto da célula em número para a ordenação.
// "remover" pode ser uma string ou um array de strings a serem
// retiradas do texto antes da conversão (ex.: "R$").
function paraNumero(valor, remover) {
  let texto = String(valor ?? "");

  [].concat(remover ?? []).forEach((trecho) => {
    if (trecho) texto = texto.split(trecho).join("");
  });

  texto = texto.trim();

  // Formato brasileiro: "21.780,00" -> "21780.00"
  if (texto.includes(",")) {
    texto = texto.replace(/\./g, "").replace(",", ".");
  }

  return parseFloat(texto) || 0;
}

function Table(props) {

  const selecionavel = props.selecionavel ?? true;
  // Id de cada linha: prioriza rowIds (se vier), depois row.id, depois o índice.
  const resolverId = (row, idx) => props.rowIds?.[idx] ?? row?.id ?? idx;

  // Pair each row with its id up front, so sorting never desyncs them.
  const buildLinhas = () =>
    (props.rows ?? []).map((row, idx) => ({
      id: resolverId(row, idx),
      cells: Array.isArray(row) ? row : row?.cells || [],
    }));

  const computarChave = () =>
    (props.rows ?? []).map((row, idx) => resolverId(row, idx)).join("|");

  const [ordenacaoAtiva, setOrdenacaoAtiva] = useState(null);
  const linhas = buildLinhas();
  if (ordenacaoAtiva) {
    ordenarLinhas(linhas, ordenacaoAtiva.tipo, ordenacaoAtiva.index, ordenacaoAtiva.crescente);
  }
  const [novaDirecao, setNovaDirecao] = useState(true);
  const [selecionadas, setSelecionadas] = useState([]);
  const chaveLinhasRef = useRef(computarChave());

  useEffect(() => {
    const proximaChave = computarChave();

    if (proximaChave !== chaveLinhasRef.current) {
      setSelecionadas([]);

      if (props.onSelectionChange) {
        props.onSelectionChange([]);
      }

      chaveLinhasRef.current = proximaChave;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.rowIds, props.rows, props.onSelectionChange]);

  function notificarSelecao(proximasSelecionadas) {
    if (props.onSelectionChange) {
      props.onSelectionChange(proximasSelecionadas);
    }
  }

  const idsVisiveis = linhas.map((linha) => linha.id);

  function handleSelectAll(event) {
    if (event.target.checked) {
      setSelecionadas(idsVisiveis);
      notificarSelecao(idsVisiveis);
    } else {
      setSelecionadas([]);
      notificarSelecao([]);
    }
  }

  function handleSelectRow(rowId) {
    const proximasSelecionadas = selecionadas.includes(rowId)
      ? selecionadas.filter((id) => id !== rowId)
      : [...selecionadas, rowId];

    setSelecionadas(proximasSelecionadas);
    notificarSelecao(proximasSelecionadas);
  }

  function ordenarLinhas(listaOrdenada, tipo, index, crescente) {
    if (tipo === "number") {
      listaOrdenada.sort((a, b) => {
        const numA = paraNumero(a.cells[index], props.removerNaOrdenacao);
        const numB = paraNumero(b.cells[index], props.removerNaOrdenacao);
        return crescente ? numA - numB : numB - numA;
      });
    } else if (tipo === "date") {
      listaOrdenada.sort((a, b) => {
        const dataA = new Date(formatarData(a.cells[index]));
        const dataB = new Date(formatarData(b.cells[index]));
        return crescente ? dataA - dataB : dataB - dataA;
      });
    } else {
      listaOrdenada.sort((a, b) => {
        const strA = String(a.cells[index]).toLowerCase();
        const strB = String(b.cells[index]).toLowerCase();
        return crescente
          ? strA.localeCompare(strB)
          : strB.localeCompare(strA);
      });
    }

  }

  function ordenacao(tipo, index) {
    setOrdenacaoAtiva({ tipo, index, crescente: novaDirecao });
    setNovaDirecao(!novaDirecao);
    setSelecionadas([]);
    notificarSelecao([]);
  }

  return (
    <div className={styles["table-container"]}>
      <table className={styles["custom-table"]}>
        <thead>
          <tr>
            {selecionavel && (
              <th className={styles.selectionColumn}>
                <input
                  className={styles["custom-checkbox"]}
                  type="checkbox"
                  checked={
                    idsVisiveis.length > 0 &&
                    idsVisiveis.every((id) => selecionadas.includes(id))
                  }
                  onChange={handleSelectAll}
                />
              </th>
            )}
            {props.columns.map((column, index) => (
              <th
                key={index}
                style={{ cursor: column.ordena ? "pointer" : "default" }}
                onClick={() => column.ordena && ordenacao(column.tipo, index)}
              >
                <div className={styles["th-elements"]}>
                  {column.name}{" "}
                  {column.ordena &&
                    (novaDirecao ? (
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        height="20px"
                        viewBox="0 -960 960 960"
                        width="20px"
                        fill="#000000"
                      >
                        <path d="M480-528 296-344l-56-56 240-240 240 240-56 56-184-184Z" />
                      </svg>
                    ) : (
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        height="20px"
                        viewBox="0 -960 960 960"
                        width="20px"
                        fill="#000000"
                      >
                        <path d="M480-344 240-584l56-56 184 184 184-184 56 56-240 240Z" />
                      </svg>
                    ))}
                </div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {linhas.length === 0 && (
            <tr>
              <td
                className={styles.emptyState}
                colSpan={props.columns.length + Number(selecionavel)}
              >
                {props.emptyMessage ?? "Nenhum item encontrado."}
              </td>
            </tr>
          )}
          {linhas.map((linha) => {
            const isSelected = selecionadas.includes(linha.id);
            return (
              <tr
                key={linha.id}
                className={isSelected ? styles["selected-row"] : ""}
              >
                {selecionavel && (
                  <td className={styles.selectionColumn}>
                    <input
                      className={styles["custom-checkbox"]}
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => handleSelectRow(linha.id)}
                    />
                  </td>
                )}
                {linha.cells.map((cell, cellIndex) => (
                  <td key={cellIndex}>{cell}</td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default Table;