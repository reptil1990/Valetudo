import React from "react";
import { Navigate, Outlet, Route, Routes } from "react-router-dom";
import HomePage from "./pages/HomePage";
import PlaceholderPage from "./pages/PlaceholderPage";
import { PageFallback } from "./shell/PageFallback";
import { AppShell } from "./shell/AppShell";

const LiveMapPage = React.lazy(() => import("./map/LiveMapPage"));
const EditMapPage = React.lazy(() => import("./map/EditMapPage"));
const RoomsPage = React.lazy(() => import("./robot/RoomsPage"));
const DrivePage = React.lazy(() => import("./robot/drive/DriveScreen"));
const CameraPage = React.lazy(() => import("./robot/camera/CameraScreen"));
const ConsumablesPage = React.lazy(() => import("./robot/ConsumablesPage"));
const StatisticsPage = React.lazy(() => import("./robot/StatisticsPage"));
const RobotOptionsPage = React.lazy(() => import("./robot/options/RobotOptions"));
const SystemOptionsPage = React.lazy(() => import("./robot/options/SystemOptions"));
const QuirksPage = React.lazy(() => import("./robot/options/Quirks"));
const MorePage = React.lazy(() => import("./pages/MorePage"));
const ComponentGallery = React.lazy(() => import("./pages/ComponentGallery"));

/*
 * Stays mounted across navigations, which the router runs as transitions: React then keeps showing the
 * previous page while the next one's chunk loads, so the fallback only appears when a lazy page is the first one shown
 */
const LazyOutlet = (): React.ReactElement => {
    return (
        <React.Suspense fallback={<PageFallback/>}>
            <Outlet/>
        </React.Suspense>
    );
};

export const AppRoutes = (): React.ReactElement => {
    return (
        <Routes>
            <Route element={<AppShell/>}>
                <Route element={<LazyOutlet/>}>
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
            </Route>
            <Route element={<LazyOutlet/>}>
                <Route path="_components" element={<ComponentGallery/>}/>
            </Route>
            <Route path="*" element={<Navigate to="/" replace/>}/>
        </Routes>
    );
};
