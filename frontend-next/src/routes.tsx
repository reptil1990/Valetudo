import React from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import EditMapPage from "./map/EditMapPage";
import LiveMapPage from "./map/LiveMapPage";
import ComponentGallery from "./pages/ComponentGallery";
import DrivePage from "./pages/DrivePage";
import HomePage from "./pages/HomePage";
import MorePage from "./pages/MorePage";
import PlaceholderPage from "./pages/PlaceholderPage";
import RoomsPage from "./pages/RoomsPage";
import { AppShell } from "./shell/AppShell";

export const AppRoutes = (): React.ReactElement => {
    return (
        <Routes>
            <Route element={<AppShell/>}>
                <Route index element={<HomePage/>}/>
                <Route path="rooms" element={<RoomsPage/>}/>
                <Route path="drive" element={<DrivePage/>}/>
                <Route path="timers" element={<PlaceholderPage title="Timers" classicPath="/valetudo/timers"/>}/>
                <Route path="consumables" element={<PlaceholderPage title="Consumables" classicPath="/robot/consumables"/>}/>
                <Route path="more" element={<MorePage/>}/>
                <Route path="map" element={<LiveMapPage/>}/>
                <Route path="map/edit" element={<EditMapPage/>}/>
            </Route>
            <Route path="_components" element={<ComponentGallery/>}/>
            <Route path="*" element={<Navigate to="/" replace/>}/>
        </Routes>
    );
};
