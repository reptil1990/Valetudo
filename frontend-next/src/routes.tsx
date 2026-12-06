import React from "react";
import { Navigate, Outlet, Route, Routes } from "react-router-dom";
import HomePage from "./pages/HomePage";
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
const TimersPage = React.lazy(() => import("./valetudo/TimersPage"));
const UpdaterPage = React.lazy(() => import("./valetudo/UpdaterPage"));
const LogPage = React.lazy(() => import("./valetudo/LogPage"));
const SystemInformationPage = React.lazy(() => import("./valetudo/SystemInformationPage"));
const ValetudoOptionsPage = React.lazy(() => import("./valetudo/ValetudoOptionsPage"));
const HelpPage = React.lazy(() => import("./valetudo/HelpPage"));
const AboutPage = React.lazy(() => import("./valetudo/AboutPage"));
const ConnectivityPage = React.lazy(() => import("./connectivity/ConnectivityPage"));
const WifiPage = React.lazy(() => import("./connectivity/WifiPage"));
const MqttPage = React.lazy(() => import("./connectivity/MqttPage"));
const NtpPage = React.lazy(() => import("./connectivity/NtpPage"));
const NetworkAdvertisementPage = React.lazy(() => import("./connectivity/NetworkAdvertisementPage"));
const AuthPage = React.lazy(() => import("./connectivity/AuthPage"));
const MapOptionsPage = React.lazy(() => import("./mapoptions/MapOptionsPage"));
const RobotCoveragePage = React.lazy(() => import("./mapoptions/RobotCoveragePage"));
const SpectatorMapPage = React.lazy(() => import("./mapoptions/SpectatorMapPage"));
const ProvisioningPage = React.lazy(() => import("./provisioning/ProvisioningPage"));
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
                    <Route path="options/valetudo" element={<ValetudoOptionsPage/>}/>
                    <Route path="options/connectivity" element={<ConnectivityPage/>}/>
                    <Route path="options/connectivity/wifi" element={<WifiPage/>}/>
                    <Route path="options/connectivity/mqtt" element={<MqttPage/>}/>
                    <Route path="options/connectivity/ntp" element={<NtpPage/>}/>
                    <Route path="options/connectivity/networkadvertisement" element={<NetworkAdvertisementPage/>}/>
                    <Route path="options/connectivity/auth" element={<AuthPage/>}/>
                    <Route path="options/map" element={<MapOptionsPage/>}/>
                    <Route path="options/map/coverage" element={<RobotCoveragePage/>}/>
                    <Route path="options/map/spectator" element={<SpectatorMapPage/>}/>
                    <Route path="timers" element={<TimersPage/>}/>
                    <Route path="updater" element={<UpdaterPage/>}/>
                    <Route path="log" element={<LogPage/>}/>
                    <Route path="system" element={<SystemInformationPage/>}/>
                    <Route path="help" element={<HelpPage/>}/>
                    <Route path="about" element={<AboutPage/>}/>
                    <Route path="more" element={<MorePage/>}/>
                    <Route path="map" element={<LiveMapPage/>}/>
                    <Route path="map/edit" element={<EditMapPage/>}/>
                </Route>
            </Route>
            <Route element={<LazyOutlet/>}>
                <Route path="provisioning" element={<ProvisioningPage/>}/>
                <Route path="_components" element={<ComponentGallery/>}/>
            </Route>
            <Route path="*" element={<Navigate to="/" replace/>}/>
        </Routes>
    );
};
