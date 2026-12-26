"use client";

import { useEffect, useState } from "react";
import Rosette from "@/components/print/Rosette";
import { codeOf, type NewKey } from "@/lib/devices";

// The same seal and code on both screens, so a person can see it is the same device.
export default function DeviceCode({ of }: { of: NewKey }) {
  const [code, setCode] = useState("");
  const { credentialId, publicKey } = of;
  useEffect(() => {
    let live = true;
    void codeOf({ credentialId, publicKey }).then((c) => live && setCode(c));
    return () => {
      live = false;
    };
  }, [credentialId, publicKey]);

  if (!code) return null;
  return (
    <div className="device-code">
      <Rosette of={code} bands={3} strands={5} inner={24} />
      <p className="mono">{code}</p>
    </div>
  );
}
