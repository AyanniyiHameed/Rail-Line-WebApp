'use client'

import { useState } from "react";
import { useRouter } from "next/navigation";
import StationInput from "./StationInput";

const NavSearch = () => {
  const router = useRouter();
  const [value, setValue] = useState("");

  return (
    <StationInput
      placeholder="Search stations or routes..."
      value={value}
      onChange={setValue}
      onSelect={(station) => {
        router.push(`/live-times?station=${station.code}`);
        setValue("");
      }}
      variant="dark"
      kind="live"
    />
  );
};

export default NavSearch;
