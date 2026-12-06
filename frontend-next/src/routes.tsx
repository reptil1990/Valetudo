import React from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import EditMapPage from "./map/EditMapPage";
import LiveMapPage from "./map/LiveMapPage";
import HomePage from "./pages/HomePage";
import MorePage from "./pages/MorePage";
import PlaceholderPage from "./pages/PlaceholderPage";
import CameraPage from "./robot/CameraPage";
import ConsumablesPage from "./robot/ConsumablesPage";
import DrivePage from "./robot/DrivePage";
import QuirksPage from "./robot/QuirksPage";
import RobotOptionsPage from "./robot/RobotOptionsPage";
import RoomsPage from "./robot/RoomsPage";
import StatisticsPage from "./robot/StatisticsPage";
import SystemOptionsPage from "./robot/SystemOptionsPage";
import { AppShell } from "./shell/AppShell";

// Only for development, so it stays out of the main chunk
const ComponentGallery = React.lazy(() => import("./pages/ComponentGallery"));

export const AppRoutes = (): React.ReactElement => {
    return (
        <Routes>
            <Route element={<AppShell/>}>
                <Route index element={<HomePage/>}/>
                <Route path="rooms" element={<RoomsPage/>}/>
                <Route path="drive" element={<DrivePage/>}/>
                <Route path="camera" element={<CameraPage/>}/>
                <Route path="consumables" element={<ConsumablesPage/>}/>
                <Route path="statistics" element={<StatisticsPage/>}/>
                <Route path="options/robot" element={<RobotOptionsPage/>}/>
                <Route path="options/robot/system" element={<SystemOptionsPage/>}/>
                <Route path="options/robot/quirks" element={<QuirksPage/>}/>
                <Route path="timers" element={<PlaceholderPage title="Timers" classicPath="/valetudo/timers"/>}/>
                <Route path="more" element={<MorePage/>}/>
                <Route path="map" element={<LiveMapPage/>}/>
                <Route path="map/edit" element={<EditMapPage/>}/>
            </Route>
            <Route
                path="_components"
                element={
                    <React.Suspense fallback={null}>
                        <ComponentGallery/>
                    </React.Suspense>
                }
            />
            <Route path="*" element={<Navigate to="/" replace/>}/>
        </Routes>
    );
};
