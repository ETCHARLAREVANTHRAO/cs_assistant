import { useLayoutEffect, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth, setJustLoggedOut } from "../context/AuthContext";
import { mountLanding } from "./landing/presentation.js";

export default function Landing() {
  const host = useRef<HTMLDivElement>(null);
  const { currentUser, loading } = useAuth();
  const navigate = useNavigate();
  useEffect(() => setJustLoggedOut(false), []);
  useLayoutEffect(() => {
    if (loading || !host.current) return;
    const root =
      host.current.shadowRoot ?? host.current.attachShadow({ mode: "open" });
    return mountLanding(root, navigate, Boolean(currentUser));
  }, [loading, currentUser, navigate]);
  return (
    <div ref={host} className="min-h-screen bg-[#030408]" aria-busy={loading} />
  );
}
