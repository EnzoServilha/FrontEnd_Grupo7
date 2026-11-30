import { createBrowserRouter, Outlet } from "react-router-dom";
import RequireAuth from "./components/RequireAuth";
import HelpPopup from "./helpfeat/HelpPopup"; import Login from "./pages/Login";
import ContaInativa from "./pages/ContaInativa";
import Dashboard from "./pages/Dashboard";
import Pecas from "./pages/Pecas";
import Pedidos from "./pages/Pedidos";
import Contatos from "./pages/Contatos";
import Periodo from "./pages/Periodo";
import VerMaisCliente from "./pages/VerMaisCliente";
import VerMaisFornecedor from "./pages/VerMaisFornecedor";
import VerMaisPecas from "./pages/VerMaisPecas";
import AssociarCodigo from "./pages/AssociarCodigo";
import AssimilarPecas from "./pages/AssimilarPecas";
import VerMaisPedidos from "./pages/VerMaisPedidos";
import CadastrarCliente from "./pages/CadastrarCliente";
import CadastrarFornecedor from "./pages/CadastrarFornecedor";
import CadastrarPeca from "./pages/CadastrarPeca";
import CadastrarPedido from "./pages/CadastrarPedido";
import EntradasESaidas from "./pages/EntradasESaidas";
import VerMaisPeriodo from "./pages/VerMaisPeriodo";
import CadastrarUsuario from "./pages/CadastrarUsuario";
import CadastrarPeriodo from "./pages/CadastrarPeriodo";
import Usuarios from "./pages/Usuarios";

const pageRoutes = [
  {
    path: "/",
    element: <Login />,
  },
  {
    path: "/inativa",
    element: <ContaInativa />,
  },
  {
    path: "/dashboard",
    element: <Dashboard />,
  },
  {
    path: "/pecas",
    element: <Pecas />,
  },
  {
    path: "/pedidos",
    element: <Pedidos />,
  },
  {
    path: "/contatos",
    element: <Contatos />,
  },
  {
    path: "/cadastrarCliente",
    element: <CadastrarCliente />,
  },
  {
    path: "/cadastrarFornecedor",
    element: <CadastrarFornecedor />,
  },
  {
    path: "/cadastrarPeca",
    element: <CadastrarPeca />,
  },
  {
    path: "/cadastrarPedido",
    element: <CadastrarPedido />,
  },
  {
    path: "/entradasESaidas",
    element: <EntradasESaidas />,
  },
  {
    path: "/periodo",
    element: <Periodo />,
  },
  {
    path: "/dashboard",
    element: <Dashboard />,
  },
  {
    path: "/verMaisCliente",
    element: <VerMaisCliente />,
  },
  {
    path: "/verMaisFornecedor",
    element: <VerMaisFornecedor />,
  },
  {
    path: "/verMaisPeca",
    element: <VerMaisPecas />,
  },
  {
    path: "/associarCodigo",
    element: <AssociarCodigo />,
  },
  {
    path: "/assimilarPecas",
    element: <AssimilarPecas />,
  },
  {
    path: "/verMaisPedido",
    element: <VerMaisPedidos />,
  },
  {
    path: "/verMaisPeriodo",
    element: <VerMaisPeriodo />,
  },
  {
    path: "/cadastrarPeriodo",
    element: <CadastrarPeriodo />,
  },
  {
    path: "/usuarios",
    element: <Usuarios />,
  },
  {
    path: "/cadastrarUsuario",
    element: <CadastrarUsuario />,
  },
  {
    path: "*",
    element: <div>Erro 404: Página não encontrada</div>,
  },
];

const rotasPublicas = new Set(["/", "/inativa", "*"]);
const rotasProtegidas = pageRoutes.filter(({ path }) => !rotasPublicas.has(path));
const rotasSemAutenticacao = pageRoutes.filter(({ path }) => rotasPublicas.has(path));

export const routes = createBrowserRouter([
  {
    element: (
      <>
        <Outlet />
        <HelpPopup />
      </>
    ),
    children: [
      ...rotasSemAutenticacao,
      {
        element: <RequireAuth />,
        children: rotasProtegidas,
      },
    ],
  },
]);