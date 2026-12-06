import React from "react";
import { ComingSoon } from "./ComingSoon";

const RoomsPage = (): React.ReactElement => {
    return <ComingSoon back={false} title="Rooms" classicPath="/" appLink={{to: "/map", label: "Open map"}}/>;
};

export default RoomsPage;
