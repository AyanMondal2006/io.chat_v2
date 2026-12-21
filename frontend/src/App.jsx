import useFocus from "./hooks/useFocus.js";
import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router";
import { Toaster } from "react-hot-toast";
import PageLoader from "./components/PageLoader.jsx";
import Layout from "./components/Layout.jsx";
import useAuthUser from "./hooks/useAuthUser.js";
import { useThemeStore } from "./store/useThemeStore.js";

const Community = lazy(() => import("./pages/CommunityPage.jsx"));
const Saved = lazy(() => import("./pages/SavedPage.jsx"));
const Calls = lazy(() => import("./pages/CallsPage.jsx"));
const Studio = lazy(() => import("./pages/StudioPage.jsx"));
const News = lazy(() => import("./pages/NewsPage.jsx"));
const Assistant = lazy(() => import("./pages/AssistantPage.jsx"));
const Settings = lazy(() => import("./pages/SettingsPage.jsx"));
const Profile = lazy(() => import("./pages/ProfilePage.jsx"));
const Home = lazy(() => import("./pages/HomePage.jsx"));
const Signup = lazy(() => import("./pages/SignUpPage.jsx"));
const Login = lazy(() => import("./pages/LoginPage.jsx"));
const Onboarding = lazy(() => import("./pages/OnboardingPage.jsx"));
const Notifications = lazy(() => import("./pages/NotificationsPage.jsx"));
const Chats = lazy(() => import("./pages/ChatDashboardPage.jsx"));
const Call = lazy(() => import("./pages/CallPage.jsx"));
const Landing = lazy(() => import("./pages/LandingPage.jsx"));

export default function App() {
  const { authUser, isLoading, isError, error, refetch } = useAuthUser();
  const theme = useThemeStore((state) => state.theme);
  const focus = useFocus(authUser?.preferences?.focusUntil);
  if (isLoading) return <PageLoader />;
  if (isError && error?.response?.status !== 401 && !authUser)
    return (
      <main className="grid min-h-dvh place-content-center gap-4 p-5">
        <h1 className="text-xl font-semibold">Couldn’t reach io.chat</h1>
        <button className="btn btn-primary" onClick={() => refetch()}>
          Try again
        </button>
      </main>
    );
  const home = authUser?.isOnboarded ? "/" : "/onboarding";
  const routes = [
    ["/community", Community],
    ["/saved", Saved],
    ["/calls", Calls],
    ["/studio", Studio],
    ["/news", News],
    ["/assistant/:id?", Assistant],
    ["/settings", Settings],
    ["/profile", Profile],
    ["/", Home],
    ["/notifications", Notifications],
    ["/chat/:id?", Chats],
    ["/call/:id", Call],
  ];
  return (
    <div data-theme={theme} className="min-h-dvh bg-base-100 text-base-content">
      <Suspense fallback={<PageLoader />}>
        <Routes>
          {routes.map(([path, Page]) => (
            <Route
              key={path}
              path={path}
              element={
                !authUser && path === "/" ? (
                  <Landing />
                ) : !authUser || !authUser.isOnboarded ? (
                  <Navigate replace to={authUser ? home : "/login"} />
                ) : Page === Call ? (
                  <Call />
                ) : Page === Chats || Page === Assistant ? (
                  <Layout showSidebar compact>
                    {(navigation) => (
                      <Page key={authUser._id} navigation={navigation} />
                    )}
                  </Layout>
                ) : (
                  <Layout showSidebar>
                    <Page />
                  </Layout>
                )
              }
            />
          ))}
          <Route path="/welcome" element={<Landing authUser={authUser} />} />
          <Route
            path="/login"
            element={authUser ? <Navigate replace to={home} /> : <Login />}
          />
          <Route
            path="/signup"
            element={authUser ? <Navigate replace to={home} /> : <Signup />}
          />
          <Route
            path="/onboarding"
            element={
              !authUser ? (
                <Navigate replace to="/login" />
              ) : authUser.isOnboarded ? (
                <Navigate replace to="/" />
              ) : (
                <Onboarding />
              )
            }
          />
          <Route path="*" element={<Navigate replace to="/" />} />
        </Routes>
      </Suspense>
      {!focus && <Toaster />}
    </div>
  );
}
