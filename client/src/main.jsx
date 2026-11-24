import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import { AuthProvider } from "./context/AuthContext";
import { ApiContext } from "./context/ApiContext";
import "./index.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <ApiContext.Provider value="http://localhost:3001/api">
          <App />
        </ApiContext.Provider>
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
);
