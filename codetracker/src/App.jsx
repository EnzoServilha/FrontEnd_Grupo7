import { RouterProvider } from "react-router-dom";
import { routes } from "./routes";
import HelpProvider from "./helpfeat/HelpProvider";
import { FeedbackProvider } from "./components/FeedbackProvider";

function App() {
  return (
    <FeedbackProvider>
      <HelpProvider>
        <RouterProvider router={routes} />
      </HelpProvider>
    </FeedbackProvider>
  );
}

export default App;