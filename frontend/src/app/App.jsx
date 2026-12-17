import { createBrowserRouter, Navigate, Route, RouterProvider, Routes, useLocation, useOutletContext, useParams } from 'react-router-dom';
import { lazy, Suspense } from 'react';
import { AuthProvider, useAuth } from '../features/auth/AuthProvider.jsx';
import AppLayout from '../layouts/AppLayout.jsx';
import ForbiddenPage from '../features/dashboard/ForbiddenPage.jsx';
import NotFoundPage from '../features/dashboard/NotFoundPage.jsx';
import ProtectedRoute from '../components/ProtectedRoute.jsx';
import HealthPage from '../components/HealthPage.jsx';
import { useTranslation } from 'react-i18next';
import LanguageSwitcher from '../components/LanguageSwitcher.jsx';
import { CatalogProvider, useCatalogPermissions } from '../features/catalogs/CatalogContext.jsx';
import { TeacherProvider } from '../features/teachers/TeacherContext.jsx';
import { ProfileProvider } from '../features/profiles/ProfileContext.jsx';
import { ClassProvider, useClassPermissions } from '../features/classes/ClassContext.jsx';
import { ScheduleRequestProvider } from '../features/schedule-requests/ScheduleRequestContext.jsx';
import '../styles/dashboard.css';

const LoginPage = lazy(() => import('../features/auth/LoginPage.jsx'));
const LoginForm = lazy(() => import('../features/auth/LoginForm.jsx'));
const OtpPage = lazy(() => import('../features/auth/OtpPage.jsx'));
const RecoveryPage = lazy(() => import('../features/auth/RecoveryPage.jsx'));
const DashboardHome = lazy(() => import('../features/dashboard/DashboardHome.jsx'));
const SecurityPage = lazy(() => import('../features/dashboard/SecurityPage.jsx'));
const CatalogPage = lazy(() => import('../features/catalogs/CatalogPage.jsx'));
const RoomUsage = lazy(() => import('../features/rooms/RoomUsage.jsx'));
const TeacherList = lazy(() => import('../features/teachers/Teachers.jsx').then(module => ({ default: module.TeacherList })));
const TeacherDetail = lazy(() => import('../features/teachers/Teachers.jsx').then(module => ({ default: module.TeacherDetail })));
const ProfileList = lazy(() => import('../features/profiles/Profiles.jsx').then(module => ({ default: module.ProfileList })));
const ProfileDetail = lazy(() => import('../features/profiles/Profiles.jsx').then(module => ({ default: module.ProfileDetail })));
const ChildrenPage = lazy(() => import('../features/profiles/Profiles.jsx').then(module => ({ default: module.ChildrenPage })));
const ClassList = lazy(() => import('../features/classes/Classes.jsx').then(module => ({ default: module.ClassList })));
const ClassDetail = lazy(() => import('../features/classes/Classes.jsx').then(module => ({ default: module.ClassDetail })));
const EnrollmentPage = lazy(() => import('../features/classes/Classes.jsx').then(module => ({ default: module.EnrollmentPage })));
const AssignmentsPage = lazy(() => import('../features/classes/Assignments.jsx').then(module => ({ default: module.AssignmentsPage })));
const MyClassesPage = lazy(() => import('../features/classes/Assignments.jsx').then(module => ({ default: module.MyClassesPage })));
const EnrollmentHistory = lazy(() => import('../features/classes/Assignments.jsx').then(module => ({ default: module.EnrollmentHistory })));
const GradeLevels = lazy(() => import('../features/classes/Assignments.jsx').then(module => ({ default: module.GradeLevels })));
const TimetablePage = lazy(() => import('../features/timetable/Timetable.jsx'));
const AttendanceReport = lazy(() => import('../features/attendance/AttendanceReport.jsx'));
const AttendanceRegister = lazy(() => import('../features/attendance/AttendanceRegister.jsx'));
const GradebookIndex = lazy(() => import('../features/grades/Gradebooks.jsx').then(module => ({ default: module.GradebookIndex })));
const GradebookDetail = lazy(() => import('../features/grades/Gradebooks.jsx').then(module => ({ default: module.GradebookDetail })));
const GradeSummary = lazy(() => import('../features/grades/GradeSummary.jsx'));
const GradeWorkflowIndex = lazy(() => import('../features/grades/GradeWorkflow.jsx').then(module => ({ default: module.GradeWorkflowIndex })));
const GradeWorkflowDetail = lazy(() => import('../features/grades/GradeWorkflow.jsx').then(module => ({ default: module.GradeWorkflowDetail })));
const LearningResults = lazy(() => import('../features/learning-results/LearningResults.jsx'));
const HomeroomTracking = lazy(() => import('../features/homeroom/HomeroomTracking.jsx'));
const ManagementReport = lazy(() => import('../features/management-reports/ManagementReport.jsx'));
const Documents = lazy(() => import('../features/documents/Documents.jsx'));
const LeaveRequests = lazy(() => import('../features/documents/LeaveRequests.jsx'));
const LessonPeriodsPage = lazy(() => import('../features/timetable/Timetable.jsx').then(module => ({ default: module.LessonPeriodsPage })));
const RequestsModule = lazy(() => import('../features/schedule-requests/ScheduleRequests.jsx').then(module => ({ default: module.RequestList })));
const RequestDetails = lazy(() => import('../features/schedule-requests/ScheduleRequests.jsx').then(module => ({ default: module.RequestDetail })));
function RequestRoute({mode, detail=false}) { const {t}=useTranslation();return <Suspense fallback={<p role="status">{t('common.loading')}</p>}>{detail?<RequestDetails/>:<RequestsModule mode={mode}/>}</Suspense>; }
function TimetableRoute({ periods = false }) {
  const { t } = useTranslation();
  return <Suspense fallback={<p role="status">{t('common.loading')}</p>}>{periods ? <LessonPeriodsPage /> : <TimetablePage />}</Suspense>;
}

function DashboardRoute() {
  const { user } = useAuth();
  const { role } = useParams();
  const { selectedRole } = useOutletContext();
  const location = useLocation();
  if (role && !user.roles.some(item => item.code === role)) return <ForbiddenPage />;
  const google = new URLSearchParams(location.search).get('google');
  if (google && google !== 'login') return <Navigate to={'/account/security' + location.search} replace />;
  if (google === 'login') return <Navigate to={location.pathname} replace />;
  return <DashboardHome activeRole={selectedRole} />;
}

function CatalogRoute({ resource }) {
  const { t } = useTranslation();
  const { canRead, canWrite, loading, error, refresh } = useCatalogPermissions();
  if (loading) return <p role="status">{t('catalog.filters.loading')}</p>;
  if (error) return <div role="alert"><p>{t('catalog.capabilityError')}</p><button className="btn btn-school" onClick={refresh}>{t('common.retry')}</button></div>;
  if (!canRead) return <ForbiddenPage />;
  return <CatalogPage key={resource} resource={resource} canWrite={canWrite} />;
}

function RoomUsageRoute() {
  const { t } = useTranslation();
  const permissions = useClassPermissions();
  if (permissions.loading) return <p role="status">{t('common.loading')}</p>;
  if (permissions.error) return <div role="alert">{t('catalog.capabilityError')} <button className="btn btn-school" onClick={permissions.refresh}>{t('common.retry')}</button></div>;
  return permissions.read ? <RoomUsage /> : <ForbiddenPage />;
}

function SessionRoutes() {
  const { loading, error, restore } = useAuth();
  const { t } = useTranslation();
  if (loading) return <main className="container py-5"><LanguageSwitcher /><p role="status">{t('common.loading')}</p></main>;
  if (error) return <main className="container py-5"><LanguageSwitcher /><p role="alert">{t(error)}</p><button className="btn btn-school" onClick={restore}>{t('common.retry')}</button></main>;
  return <Suspense fallback={<main className="container py-5"><p role="status">{t('common.loading')}</p></main>}><Routes>
    <Route path="/login" element={<LoginPage />}>
      <Route index element={<LoginForm />} />
      <Route path="account" element={<Navigate to="/login" replace />} />
      <Route path="otp" element={<OtpPage />} />
      <Route path="recovery" element={<RecoveryPage key="start" step="start" />} />
      <Route path="recovery/code" element={<RecoveryPage key="code" step="code" />} />
      <Route path="recovery/reset" element={<RecoveryPage key="reset" step="reset" />} />
    </Route>
    <Route element={<ProtectedRoute />}>
      <Route path="/dashboard/security/verify" element={<OtpPage security />} />
      <Route element={<CatalogProvider><TeacherProvider><ProfileProvider><ClassProvider><ScheduleRequestProvider><AppLayout /></ScheduleRequestProvider></ClassProvider></ProfileProvider></TeacherProvider></CatalogProvider>}>
        <Route path="/dashboard" element={<DashboardRoute />} />
        <Route path="/dashboard/view/:role" element={<DashboardRoute />} />
        <Route path="/account/security" element={<SecurityPage />} />
        <Route path="/catalog/academic-years" element={<CatalogRoute resource="academic-years" />} />
        <Route path="/catalog/subjects" element={<CatalogRoute resource="subjects" />} />
        <Route path="/catalog/rooms" element={<CatalogRoute resource="rooms" />} />
        <Route path="/catalog/rooms/:id/usage" element={<RoomUsageRoute />} />
        <Route path="/teachers" element={<TeacherList />} />
        <Route path="/teachers/me" element={<TeacherDetail self />} />
        <Route path="/teachers/:id" element={<TeacherDetail />} />
        <Route path="/students" element={<ProfileList kind="students" />} />
        <Route path="/students/me" element={<ProfileDetail kind="students" self />} />
        <Route path="/students/:id" element={<ProfileDetail kind="students" />} />
        <Route path="/students/:id/enrollment-history" element={<EnrollmentHistory />} />
        <Route path="/guardians" element={<ProfileList kind="guardians" />} />
        <Route path="/guardians/me" element={<ProfileDetail kind="guardians" self />} />
        <Route path="/guardians/me/students" element={<ChildrenPage />} />
        <Route path="/guardians/:id" element={<ProfileDetail kind="guardians" />} />
        <Route path="/classes" element={<ClassList />} />
        <Route path="/grade-levels" element={<GradeLevels />} />
        <Route path="/classes/:id" element={<ClassDetail />} />
        <Route path="/enrollments" element={<EnrollmentPage />} />
        <Route path="/teaching-assignments" element={<AssignmentsPage />} />
        <Route path="/my-classes" element={<MyClassesPage />} />
        <Route path="/timetables" element={<TimetableRoute />} />
        <Route path="/attendance" element={<AttendanceReport />} />
        <Route path="/attendance/lessons/:entryId" element={<AttendanceRegister />} />
        <Route path="/gradebook" element={<GradebookIndex />} />
        <Route path="/gradebook/:semesterId/:classId/:subjectId" element={<GradebookDetail />} />
        <Route path="/gradebook/:semesterId/:classId/:subjectId/summary" element={<GradeSummary />} />
        <Route path="/grade-workflows" element={<GradeWorkflowIndex />} />
        <Route path="/grade-workflows/:semesterId/:classId" element={<GradeWorkflowDetail />} />
        <Route path="/learning-results" element={<LearningResults />} />
        <Route path="/homeroom-tracking" element={<HomeroomTracking />} />
        <Route path="/management-reports" element={<ManagementReport />} />
        <Route path="/documents" element={<Documents />} />
        <Route path="/leave-requests" element={<LeaveRequests />} />
        <Route path="/lesson-periods" element={<TimetableRoute periods />} />
        <Route path="/schedule-requests" element={<RequestRoute mode="own" />} />
        <Route path="/schedule-requests/review" element={<RequestRoute mode="review" />} />
        <Route path="/schedule-requests/approval" element={<RequestRoute mode="approval" />} />
        <Route path="/schedule-requests/:id" element={<RequestRoute detail />} />
      </Route>
    </Route>
    <Route path="/" element={<Navigate to="/dashboard" replace />} />
    <Route path="*" element={<NotFoundPage />} />
  </Routes></Suspense>;
}

const router = createBrowserRouter([
  { path: '/health', element: <HealthPage /> },
  { path: '*', element: <AuthProvider><SessionRoutes /></AuthProvider> },
]);

export default function App() { return <RouterProvider router={router} />; }
