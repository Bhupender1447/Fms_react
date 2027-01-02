import { lazy, Suspense } from "react";
import AppExperience from "./components/AppExperience";
import NotFound from "./websitefiles/NotFound";
import { Navigate, Route, Routes } from "react-router-dom";
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import ProtectedRoute from "./components/ProtectedRoute";
import WebsiteLayout from "./WebsiteLayout";
import AdminLayout from "./AdminLayout";
import Header from "./websitefiles/Header";
import Footer from "./websitefiles/Footer";
import Footeradmin from "./admindashboard/Footer";
import { DriverRecorderProvider } from "./Driverdashboard/eld/DriverRecorderContext";

const Home = lazy(() => import('./websitefiles/Home'));
const ShipmentTracking = lazy(() => import('./websitefiles/ShipmentTracking'));
const Adminheader = lazy(() => import('./admindashboard/Adminheader'));
const Agentheader = lazy(() => import('./Agentdashboard/Agentheader'));
const Driverheader = lazy(() => import('./Driverdashboard/Driverheader'));

const DriverLeave = lazy(() => import('./admindashboard/planning/DriverLeave'));
const TrailerPool = lazy(() => import('./admindashboard/planning/TrailerPool'));
const CompanyReports = lazy(() => import('./admindashboard/reports/CompanyReports'));
const IsoviaAdministration = lazy(() => import('./admindashboard/IsoviaAdministration'));
const WorkItemCenter = lazy(() => import('./admindashboard/work-items/WorkItemCenter'));
const Dashboard = lazy(() => import("./admindashboard/Dashboard"));
const CreateRoute = lazy(() => import("./admindashboard/routes/CreateRoute"));
const ManageRoutes = lazy(() => import("./admindashboard/routes/ManageRoutes"));
const RouteDetails = lazy(() => import("./admindashboard/routes/RouteDetails"));
const RouteOverview = lazy(() => import("./admindashboard/routes/RouteOverview"));
const Createorder = lazy(() => import("./admindashboard/order/Createorder"));
const Orders = lazy(() => import("./admindashboard/order/Orders"));
const Createtrips = lazy(() => import("./admindashboard/trips/Createtrips"));
const Triplist = lazy(() => import("./admindashboard/trips/Triplist"));
const Invoices = lazy(() => import("./admindashboard/invoices/Invoices"));
const ProfileInfo = lazy(() => import("./admindashboard/Profile/ProfileInfo"));
const Trailors = lazy(() => import("./admindashboard/trailors/Trailors"));
const Create = lazy(() => import("./admindashboard/trailors/Create"));
const Trailerbulk = lazy(() => import("./admindashboard/trailors/Trailerbulk"));
const Trucks = lazy(() => import("./admindashboard/trucks/Trucks"));
const Createtrucks = lazy(() => import("./admindashboard/trucks/Create"));
const TruckPerformance = lazy(() => import("./admindashboard/trucks/TruckPerformance"));
const Owners = lazy(() => import("./admindashboard/owners/Owners"));
const Createowners = lazy(() => import("./admindashboard/owners/Create"));
const Ownerbulk = lazy(() => import("./admindashboard/owners/Ownerbulk"));
const Drivers = lazy(() => import("./admindashboard/drivers/Drivers"));
const Createdrivers = lazy(() => import("./admindashboard/drivers/Create"));
const Fleets = lazy(() => import("./admindashboard/fleets/Fleets"));
const Createfleets = lazy(() => import("./admindashboard/fleets/Create"));
const Employees = lazy(() => import("./admindashboard/employees/Employees"));
const Createemployees = lazy(() => import("./admindashboard/employees/Create"));
const Update = lazy(() => import("./admindashboard/order/Update"));
const Vendors = lazy(() => import("./admindashboard/vendors/Vendors"));
const Createvendors = lazy(() => import("./admindashboard/vendors/Create"));
const CarrierManagementCenter = lazy(() => import('./admindashboard/carriers/CarrierManagementCenter'));
const CarrierGuestOnboarding = lazy(() => import('./admindashboard/carriers/CarrierGuestOnboarding'));
const Createcarriers = lazy(() => import("./admindashboard/carriers/Create"));
const Yardsdata = lazy(() => import("./admindashboard/yards/Yardsdata"));
const Customers = lazy(() => import("./admindashboard/customers/Customers"));
const Createcustomer = lazy(() => import("./admindashboard/customers/Create"));
const Factorings = lazy(() => import("./admindashboard/factorings/Factorings"));
const Createfactorings = lazy(() => import("./admindashboard/factorings/Create"));
const Brokers = lazy(() => import("./admindashboard/brokers/Brokers"));
const Createbrokers = lazy(() => import("./admindashboard/brokers/Create"));
const Location = lazy(() => import("./admindashboard/locations/Location"));
const Createlocation = lazy(() => import("./admindashboard/locations/Create"));
const Importers = lazy(() => import("./admindashboard/importers/Importers"));
const Createimporters = lazy(() => import("./admindashboard/importers/Create"));
const Extracharges = lazy(() => import("./admindashboard/extracharges/Extracharges"));
const Createextracharges = lazy(() => import("./admindashboard/extracharges/Create"));
const Terms = lazy(() => import("./admindashboard/terms/Terms"));
const Createterms = lazy(() => import("./admindashboard/terms/Create"));
const Mtypes = lazy(() => import("./admindashboard/mtypes/Mtypes"));
const Createmtypes = lazy(() => import("./admindashboard/mtypes/Create"));
const Creatediscounttypes = lazy(() => import("./admindashboard/discounttypes/Create"));
const Discounttypes = lazy(() => import("./admindashboard/discounttypes/Discounttypes"));
const Createmplans = lazy(() => import("./admindashboard/mplans/Create"));
const Mplans = lazy(() => import("./admindashboard/mplans/Mplans"));
const Createdoctypes = lazy(() => import("./admindashboard/doctypes/Create"));
const Doctypes = lazy(() => import("./admindashboard/doctypes/Doctypes"));
const Ads = lazy(() => import("./admindashboard/ads/Ads"));
const Createads = lazy(() => import("./admindashboard/ads/Create"));
const Etypes = lazy(() => import("./admindashboard/etypes/Etypes"));
const Createetypes = lazy(() => import("./admindashboard/etypes/Create"));
const Itypes = lazy(() => import("./admindashboard/itypes/Itypes"));
const Createitypes = lazy(() => import("./admindashboard/itypes/Create"));
const Createeqptypes = lazy(() => import("./admindashboard/eqptypes/Create"));
const Eqptypes = lazy(() => import("./admindashboard/eqptypes/Eqptypes"));
const Userinfoset = lazy(() => import("./admindashboard/users/Userinfoset"));
const DriverDashboard = lazy(() => import("./Driverdashboard/Dashboard"));
const Assignorder = lazy(() => import("./admindashboard/order/Assign"));
const Assigntrip = lazy(() => import("./admindashboard/trips/Assign"));
const TripDriverlist = lazy(() => import("./Driverdashboard/trips/Triplist"));
const TripDetails = lazy(() => import("./Driverdashboard/trips/TripDetails"));
const Income = lazy(() => import("./Driverdashboard/income/DriverEarnings"));
const TruckNavigation = lazy(() => import("./Driverdashboard/trips/TruckNavigation.jsx"));
const DailyLogbook = lazy(() => import("./Driverdashboard/dutystatus/DailyLogbook"));
const NativeDriverRecorder = lazy(() => import("./Driverdashboard/eld/NativeDriverRecorder"));
const Updatetrailors = lazy(() => import("./admindashboard/trailors/Update"));
const Updatetrucks = lazy(() => import("./admindashboard/trucks/Updatetrucks"));
const Updateowners = lazy(() => import("./admindashboard/owners/Update"));
const Updatefleets = lazy(() => import("./admindashboard/fleets/Update"));
const Updatedrivers = lazy(() => import("./admindashboard/drivers/Update"));
const Updateemployees = lazy(() => import("./admindashboard/employees/Update"));
const Updatevendors = lazy(() => import("./admindashboard/vendors/Update"));
const Updatecarriers = lazy(() => import("./admindashboard/carriers/Update"));
const Updatecustomer = lazy(() => import("./admindashboard/customers/Update"));
const Updatefactorings = lazy(() => import("./admindashboard/factorings/Update"));
const Updatebrokers = lazy(() => import("./admindashboard/brokers/Update"));
const Updateimporters = lazy(() => import("./admindashboard/importers/Update"));
const UpdateLocation = lazy(() => import("./admindashboard/locations/Update"));
const Updateextracharges = lazy(() => import("./admindashboard/extracharges/Update"));
const Updateterms = lazy(() => import("./admindashboard/terms/Update"));
const Updatemtype = lazy(() => import("./admindashboard/mtypes/Update"));
const Updatediscounttypes = lazy(() => import("./admindashboard/discounttypes/Update"));
const Updatemplans = lazy(() => import("./admindashboard/mplans/Update"));
const Updatedoctypes = lazy(() => import("./admindashboard/doctypes/Update"));
const Updateads = lazy(() => import("./admindashboard/ads/Update"));
const Updateetypes = lazy(() => import("./admindashboard/etypes/Update"));
const Updateitypes = lazy(() => import("./admindashboard/itypes/Update"));
const Updateeqptypes = lazy(() => import("./admindashboard/eqptypes/Update"));
const Createagent = lazy(() => import("./admindashboard/agent/Create"));
const Agentlist = lazy(() => import("./admindashboard/agent/Agentlist"));
const AgentDashboard = lazy(() => import("./Agentdashboard/Dashboard"));
const Incomeagent = lazy(() => import("./Agentdashboard/income/Income"));
const Orderlist = lazy(() => import("./Agentdashboard/orders/Orderlist"));
const Editagent = lazy(() => import("./admindashboard/agent/Editagent"));
const Updatetrip = lazy(() => import("./admindashboard/trips/Updatetripe"));
const Orderhistory = lazy(() => import("./admindashboard/order/Orderhistory"));
const Dashboardaccounting = lazy(() => import("./admindashboard/accounting/Dashboardaccounting"));
const VehicleTable = lazy(() => import("./admindashboard/gomotive/VehicleTable"));
const GomotiveUsers = lazy(() => import("./admindashboard/gomotive/GomotiveUsers"));
const LogTable = lazy(() => import("./admindashboard/gomotive/LogTable"));
const CredentialsUI = lazy(() => import("./admindashboard/Credential/CredentialsUI"));
const SamsaraDrivers = lazy(() => import("./admindashboard/Samsara/SamsaraUsers"));
const TripMap = lazy(() => import("./admindashboard/livemap"));
const DispatchBoard = lazy(() => import("./admindashboard/Dispatch_board"));
const Loadboard = lazy(() => import("./admindashboard/Loadboard"));
const WorldModel = lazy(() => import("./admindashboard/sis/WorldModel"));
const Safety = lazy(() => import("./admindashboard/sis/Safety"));
const DriverOnboarding = lazy(() => import("./admindashboard/sis/DriverOnboarding"));
const Connections = lazy(() => import("./admindashboard/sis/Connections"));
const EvidenceReview = lazy(() => import("./admindashboard/sis/EvidenceReview"));
const SisSupervisor = lazy(() => import("./admindashboard/sis/Supervisor"));
const NativeEldPrototype = lazy(() => import("./admindashboard/eld/NativeEldPrototype.jsx"));
const TripViewer = lazy(() => import("./admindashboard/trips/TripViewer"));
const SplitRoutes = lazy(() => import("./admindashboard/trips/Splitetrip"));
const Driverpaylist = lazy(() => import("./admindashboard/accounting/Driverpaylist"));
const NetIncomeTable = lazy(() => import("./admindashboard/accounting/NetIncomeTable"));
const TripRecalculateForm = lazy(() => import("./Driverdashboard/trips/TripRecalculateForm"));
const TripStatusForm = lazy(() => import("./Driverdashboard/trips/TripStatusForm"));
const HoursOfServiceForm = lazy(() => import("./admindashboard/hos/HoursOfServiceReport"));
const VehicleDriverLogs = lazy(() => import("./admindashboard/hos/Hosalldata"));
const TripForm = lazy(() => import("./Driverdashboard/dutystatus/onduty"));
const OffDutyButton = lazy(() => import("./Driverdashboard/dutystatus/offduty"));
const Dutylist = lazy(() => import("./Driverdashboard/dutystatus/listofduty"));
const DriverHOS = lazy(() => import("./admindashboard/drivers/Hosview"));
const DriverListing = lazy(() => import("./admindashboard/drivers/DriverListing"));
const DriverDutyNotification = lazy(() => import("./admindashboard/hos/DriverDutyNotification"));
const FleetHosRoster = lazy(() => import("./admindashboard/hos/FleetHosRoster"));
const Dutychart = lazy(() => import("./Driverdashboard/dutystatus/Dutychart"));
const DailyLogDetail = lazy(() => import("./Driverdashboard/dutystatus/DailyLogDetail"));
const LiveLocationMap = lazy(() => import("./Driverdashboard/dutystatus/LiveLocationMap"));
const FinanceManager = lazy(() => import("./admindashboard/finance/FinanceManager"));
const TripIncome = lazy(() => import("./admindashboard/finance/TripIncome"));
const ExpenseManager = lazy(() => import("./Driverdashboard/Expense/ExpenseManager"));
const OrderIncomeList = lazy(() => import("./admindashboard/finance/Orderincome"));
const OrderTripIncomeList = lazy(() => import("./admindashboard/finance/OrderTripIncomeList"));
const Expense = lazy(() => import("./admindashboard/finance/Expense"));
const Iftalisting = lazy(() => import("./admindashboard/ifta/Iftalisting"));
const Ifta = lazy(() => import("./admindashboard/ifta/Ifta"));
const IftaMileageCalculation = lazy(() => import("./admindashboard/ifta/IftaMileageCalculation"));
const IftaFuelCalculation = lazy(() => import("./admindashboard/ifta/IftaFuelCalculation"));
const IftaValidation = lazy(() => import("./admindashboard/ifta/IftaValidation"));
const IftaFinalReport = lazy(() => import("./admindashboard/ifta/IftaFinalReport"));
const AceTripForm = lazy(() => import("./admindashboard/borderconnect/AceTripForm"));
const AciTripForm = lazy(() => import("./admindashboard/borderconnect/AciTripForm"));
const CustomsReviewWorkspace = lazy(() => import("./admindashboard/borderconnect/CustomsReviewWorkspace"));
const SubmissionSheet = lazy(() => import("./admindashboard/borderconnect/SubmissionSheet"));
const CustomPaperwork = lazy(() => import("./admindashboard/CustomPaperwork/CustomPaperwork"));
const DriverCustomPaperwork = lazy(() => import("./Driverdashboard/CustomPaperwork/DriverCustomPaperwork"));
const ListCoversheet = lazy(() => import("./admindashboard/listCoversheet/ListCoversheet"));
const RevenueExpensesList = lazy(() => import("./admindashboard/accounting/RevenueExpenseslist"));
const AccountsPayableReceivableList = lazy(() => import("./admindashboard/accounting/AccountsPayableReceivablelist"));
const BalanceSheet = lazy(() => import("./admindashboard/accounting/BalanceSheet"));
const ProfitAndLoss = lazy(() => import("./admindashboard/accounting/ProfitAndLoss"));
const GeneralLedger = lazy(() => import("./admindashboard/accounting/GeneralLedger"));
const TripReview = lazy(() => import("./admindashboard/trips/TripReview"));
const LocationIncomeList = lazy(() => import("./admindashboard/accounting/LocationIncomeList"));
const Agentpaylist = lazy(() => import("./admindashboard/accounting/Agentpaylist"));
const Bulkuploaddriver = lazy(() => import("./admindashboard/drivers/Bulkupload"));
const About = lazy(() => import("./websitefiles/About"));
const Partners = lazy(() => import("./websitefiles/Partners"));
const IsoviaFreightManagementSystem = lazy(() => import("./websitefiles/IsoviaFreightManagementSystem"));
const IsoviaFreightManagementSystem2 = lazy(() => import("./websitefiles/IsoviaFreightManagementSystem2"));
const News = lazy(() => import("./websitefiles/News"));
const Article1 = lazy(() => import("./websitefiles/Article1"));
const Article2 = lazy(() => import("./websitefiles/Article2"));
const Article3 = lazy(() => import("./websitefiles/Article3"));
const Article4 = lazy(() => import("./websitefiles/Article4"));
const Article5 = lazy(() => import("./websitefiles/Article5"));
const Article6 = lazy(() => import("./websitefiles/Article6"));
const Contactus = lazy(() => import("./websitefiles/Contactus"));
const Loginmain = lazy(() => import("./websitefiles/Loginmain"));
const Alllogin = lazy(() => import("./websitefiles/Alllogin"));
const Adminlogin = lazy(() => import("./websitefiles/Adminlogin"));
const Planner = lazy(() => import("./admindashboard/planning/Planner"));
const Driverlogin = lazy(() => import("./websitefiles/Driverlogin"));
const Agentslogin = lazy(() => import("./websitefiles/Agentslogin"));
const Registerpage = lazy(() => import("./websitefiles/Registerpage"));
const AddTrailerActivity = lazy(() => import("./admindashboard/trailors/AddTrailerActivity"));
const TrailerPerformance = lazy(() => import("./admindashboard/trailors/TrailerPerformance"));
const CheckHos = lazy(() => import("./admindashboard/drivers/Checkhos"));
const Truckbulk = lazy(() => import("./admindashboard/trucks/Truckbulk"));
const EldDailyLogs = lazy(() => import("./admindashboard/eld/EldDailyLogs"));
const TruckComplianceChecklist = lazy(() => import("./admindashboard/trucks/TruckComplianceChecklist"));
const TruckExpiryChecklist = lazy(() => import("./admindashboard/trucks/TruckExpiryChecklist"));
const OcrExpensesTable = lazy(() => import("./admindashboard/ocr/OcrExpensesTable"));
const TruckFaults = lazy(() => import("./admindashboard/trucks/TruckFaults"));
const OwnerFleetSummary = lazy(() => import("./admindashboard/owners/OwnerFleetSummary"));
const EldDashboard = lazy(() => import("./admindashboard/eld/EldDailyLogs"));
const Updatecarriersupload = lazy(() => import("./admindashboard/carriers/Updatecarriersupload"));
const AutoSuspendCarriers = lazy(() => import("./admindashboard/carriers/AutoSuspendCarriers"));
const SplitTripCityHighway = lazy(() => import("./admindashboard/trips/SplitTripCityHighway"));
const AddAdditionalStop = lazy(() => import("./admindashboard/trips/AddAdditionalStop"));
const PerformanceDashboard = lazy(() => import("./admindashboard/drivers/PerformanceDashboard"));
const NotificationConfig = lazy(() => import("./admindashboard/drivers/NotificationConfig"));
const CommunicationsWorkspace = lazy(() => import("./admindashboard/communications/CommunicationsWorkspace"));
const CompanyHosSettings = lazy(() => import("./admindashboard/hos/CompanyHosSettings"));
const RatexIndex = lazy(() => import("./admindashboard/loadboard/RatexIndex"));
const MaintenanceOverview = lazy(() => import("./admindashboard/maintenance/MaintenanceOverview"));
const MaintenanceRecords = lazy(() => import("./admindashboard/maintenance/MaintenanceRecords"));
const MaintenanceDefects = lazy(() => import("./admindashboard/maintenance/MaintenanceDefects"));
const MaintenanceSchedules = lazy(() => import("./admindashboard/maintenance/MaintenanceSchedules"));




function App() {


  return (
    <>
      <ToastContainer />
      <AppExperience />
      <DriverRecorderProvider><Suspense fallback={<div className="ifm-route-loading" role="status" aria-live="polite"><span className="ifm-route-loading__mark" aria-hidden="true" /><strong>Loading Isovia workspace</strong><small>Preparing your current work area…</small></div>}><Routes>

        {/* website */}
        <Route path="/" element={<><WebsiteLayout />
          <Header /><Home /><Footer />
        </>} />
        <Route path="/tracking/:token" element={<ShipmentTracking />} />
        <Route path="/aboutus" element={<><WebsiteLayout /><Header /><About /><Footer /></>} />
        <Route path="/partner" element={<><WebsiteLayout /><Header /><Partners /><Footer /></>} />
        <Route path="/freightmanagement" element={<><WebsiteLayout /><Header /><IsoviaFreightManagementSystem /><Footer /></>} />
        <Route path="/fleetmanagement" element={<><WebsiteLayout /><Header /><IsoviaFreightManagementSystem2 /><Footer /></>} />
        <Route path="/news" element={<><WebsiteLayout /><Header /><News /><Footer /></>} />
        <Route path="/Article1" element={<><WebsiteLayout /><Header /><Article1 /><Footer /></>} />
        <Route path="/Article2" element={<><WebsiteLayout /><Header /><Article2 /><Footer /></>} />
        <Route path="/Article3" element={<><WebsiteLayout /><Header /><Article3 /><Footer /></>} />
        <Route path="/Article4" element={<><WebsiteLayout /><Header /><Article4 /><Footer /></>} />
        <Route path="/Article5" element={<><WebsiteLayout /><Header /><Article5 /><Footer /></>} />
        <Route path="/Article6" element={<><WebsiteLayout /><Header /><Article6 /><Footer /></>} />
        <Route path="/contact" element={<><WebsiteLayout /><Header /><Contactus /><Footer /></>} />
        <Route path="/loginmain" element={<><WebsiteLayout /><Header /><Loginmain /><Footer /></>} />
        <Route path="/alllogin" element={<><WebsiteLayout /><Header /><Alllogin /><Footer /></>} />
        <Route path="/admin-login" element={<><WebsiteLayout /><Header /><Adminlogin /><Footer /></>} />
        <Route path="/driver-login" element={<><WebsiteLayout /><Header /><Driverlogin /><Footer /></>} />
        <Route path="/agents-login" element={<><WebsiteLayout /><Header /><Agentslogin /><Footer /></>} />
        <Route path="/registration" element={<><WebsiteLayout /><Header /><Registerpage /><Footer /></>} />
        <Route path="/carrier-onboarding" element={<CarrierGuestOnboarding />} />
        {/* 
        <Route path="/carrier-upload/:formId" element={<><Header /><Carrieruploadpdf /><Footer /></>} />
       
        <Route path="/service" element={<><Header /><Service /><Footer /></>} />
        <Route path="/shop" element={<><Header /><Shop /><Footer /></>} />
        <Route path="/company" element={<><Header /><Company /><Footer /></>} />
        <Route path="/registration" element={<><Header /><RegistrationForm /><Footer /></>} />
        <Route path="/login" element={<><Header /><Login /><Footer /></>} />
        <Route path="/logindriver" element={<><Header /><DriverLogin /><Footer /></>} />
        <Route path="/Article1" element={<><Header /><Article1 /><Footer /></>} />
        <Route path="/Article2" element={<><Header /><Article2 /><Footer /></>} />
        <Route path="/Article3" element={<><Header /><Article3 /><Footer /></>} />
        <Route path="/loginagent" element={<><Header /><AgentLogin /><Footer /></>} />
        <Route path="/partner" element={<><Header /><Partner /><Footer /></>} />
       
       
       
        <Route path="/blog" element={<><Header /><Blog /><Footer /></>} /> */}
        {/*end website */}

        {/* Agent */}
        <Route element={<ProtectedRoute allowedRoles={['agent']} redirectTo="/agents-login" />}>
        <Route path="/agentdashboard" element={<div className="skin-blue sidebar-mini"><Agentheader /><AgentDashboard /></div>} />
        <Route path="/agent/trailer-pool" element={<div className="skin-blue sidebar-mini"><Agentheader /><TrailerPool /></div>} />
        <Route path="/agentorder" element={<div className="skin-blue sidebar-mini"><Agentheader /><Orderlist /></div>} />
        <Route path="/agentupdate/:id" element={<div className="skin-blue sidebar-mini"><Agentheader /><Update /></div>} />
        <Route path="/agentincome" element={<div className="skin-blue sidebar-mini"><Agentheader /><Incomeagent /></div>} />
        <Route path="/agentgetOrderincome" element={<div className="skin-blue sidebar-mini"><Agentheader /><OrderIncomeList /></div>} />
        <Route path="/agentordertripIncome" element={<div className="skin-blue sidebar-mini"><Agentheader /><OrderTripIncomeList /></div>} />
        <Route path="/agentexpense" element={<div className="skin-blue sidebar-mini"><Agentheader /><Expense /></div>} />
        </Route>

        {/*end Agent */}


        {/* admin panel */}
        <Route element={<ProtectedRoute allowedRoles={['admin', 'user']} redirectTo="/admin-login" />}>
        <Route path="/gettripIncome" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><TripIncome /><Footeradmin /></div>} />



        <Route path="/admin" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Dashboard /><Footeradmin /></div>} />
        <Route path="/dashboard" element={<Navigate to="/admin" replace/>}/>
        <Route path="/workspace/dashboard" element={<Navigate to="/admin" replace/>}/>
        <Route path="/isovia-admin" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><IsoviaAdministration /><Footeradmin /></div>} />
        <Route path="/workspace/driver-leave" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><DriverLeave staff /><Footeradmin /></div>} />
        <Route path="/workspace/trailer-pool" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><TrailerPool /><Footeradmin /></div>} />
        <Route path="/work-items" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><WorkItemCenter /><Footeradmin /></div>} />
        <Route path="/planning/orders" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Planner kind="orders" /><Footeradmin /></div>} />
        <Route path="/planning/trips" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Planner kind="trips" /><Footeradmin /></div>} />
        <Route path="/workspace/email/*" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><CommunicationsWorkspace /><Footeradmin /></div>} />
        <Route path="/hos" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><HoursOfServiceForm /><Footeradmin /></div>} />
        <Route path="/addTrailerActivity" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><AddTrailerActivity /><Footeradmin /></div>} />
        <Route path="/trailerPerformance" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><TrailerPerformance /><Footeradmin /></div>} />
        <Route path="/checkhos" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><CheckHos /><Footeradmin /></div>} />
        <Route path="/hosgetall" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><VehicleDriverLogs /><Footeradmin /></div>} />
        <Route path="/driverdutynotification" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><DriverDutyNotification /><Footeradmin /></div>} />
        <Route path="/hos-fleet" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><FleetHosRoster /><Footeradmin /></div>} />
        <Route path="/hos/company-settings" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><CompanyHosSettings /><Footeradmin /></div>} />
        <Route path="/reports" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><CompanyReports /><Footeradmin /></div>} />
        <Route path="/accounting" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Dashboardaccounting /><Footeradmin /></div>} />
        <Route path="/accounting/balance-sheet" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><BalanceSheet /><Footeradmin /></div>} />
        <Route path="/accounting/profit-loss" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><ProfitAndLoss /><Footeradmin /></div>} />
        <Route path="/accounting/general-ledger" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><GeneralLedger defaultTab="ledger" /><Footeradmin /></div>} />
        <Route path="/accounting/trial-balance" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><GeneralLedger defaultTab="trial" /><Footeradmin /></div>} />
        <Route path="/accounting/chart-of-accounts" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><GeneralLedger defaultTab="coa" /><Footeradmin /></div>} />
        <Route path="/createorder" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Createorder /><Footeradmin /></div>} />
        <Route path="/orderlist" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Orders /><Footeradmin /></div>} />
        <Route path="/orderhistory" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Orderhistory /><Footeradmin /></div>} />
        <Route path="/driverpaylist" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Driverpaylist /><Footeradmin /></div>} />
        <Route path="/agentpaylist" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Agentpaylist /><Footeradmin /></div>} />
        <Route path="/netincometable" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><NetIncomeTable /><Footeradmin /></div>} />
        <Route path="/assign/:id" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Assignorder /><Footeradmin /></div>} />
        <Route path="/update/:id" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Update /><Footeradmin /></div>} />
        <Route path="/createagent" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Createagent /><Footeradmin /></div>} />
        <Route path="/agentlist" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Agentlist /><Footeradmin /></div>} />
        <Route path="/agentedit/:agentId" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Editagent /><Footeradmin /></div>} />
        <Route path="/gomotive/vehicletable" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><VehicleTable /><Footeradmin /></div>} />
        <Route path="/gomotive/gomotiveusers" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><GomotiveUsers /><Footeradmin /></div>} />
        <Route path="/gomotive/logtable" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><LogTable /><Footeradmin /></div>} />
        {/* <Route path="/gomotive/vehicletable" element={<div className="skin-blue sidebar-mini"><AdminLayout/><Adminheader /><VehicleTable /><Footeradmin /></div>} /> */}
        <Route path="/samsara/samsarausers" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><SamsaraDrivers /><Footeradmin /></div>} />
        {/* <Route path="/gomotive/logtable" element={<div className="skin-blue sidebar-mini"><AdminLayout/><Adminheader /><LogTable /><Footeradmin /></div>} /> */}
        <Route path="/createtrips" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Createtrips /><Footeradmin /></div>} />
        <Route path="/tripsmap" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><TripMap /><Footeradmin /></div>} />
        <Route path="/routes/create" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><CreateRoute /><Footeradmin /></div>} />
        <Route path="/routes/manage" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><ManageRoutes /><Footeradmin /></div>} />
        <Route path="/routes/view" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><RouteOverview /><Footeradmin /></div>} />
        <Route path="/routes/:routeId" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><RouteDetails /><Footeradmin /></div>} />
        <Route path="/tripviewer/:tripId" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><TripViewer /><Footeradmin /></div>} />
        <Route path="/tripsplit/:tripId" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><SplitRoutes /><Footeradmin /></div>} />
        <Route path="/DispatchBoard" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><DispatchBoard /><Footeradmin /></div>} />
        <Route path="/loadboard" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Loadboard /><Footeradmin /></div>} />
        <Route path="/loadboard/ratex-index" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><RatexIndex /><Footeradmin /></div>} />
        <Route path="/sis/world-model" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><WorldModel /><Footeradmin /></div>} />
        <Route path="/sis/safety" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Safety /><Footeradmin /></div>} />
        <Route path="/sis/driver-onboarding" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><DriverOnboarding /><Footeradmin /></div>} />
        <Route path="/sis/connections" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Connections /><Footeradmin /></div>} />
        <Route path="/sis/review" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><EvidenceReview /><Footeradmin /></div>} />
        <Route path="/sis/supervisor" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><SisSupervisor /><Footeradmin /></div>} />
        <Route path="/sis/native-eld" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><NativeEldPrototype /><Footeradmin /></div>} />
        <Route path="/triplist" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Triplist /><Footeradmin /></div>} />
        <Route path="/trips/update/:id" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Updatetrip /><Footeradmin /></div>} />
        <Route path="trips/assign/:id" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Assigntrip /><Footeradmin /></div>} />
        <Route path="/trips/review/:tripId" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><TripReview /><Footeradmin /></div>} />
        <Route path="/invoices" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Invoices /><Footeradmin /></div>} />
        <Route path="/profile" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><ProfileInfo /><Footeradmin /></div>} />
        <Route path="/trailors" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Trailors /><Footeradmin /></div>} />
        <Route path="/configurations" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><CredentialsUI /><Footeradmin /></div>} />
        <Route path="/trailors/create" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Create /><Footeradmin /></div>} />
        <Route path="/trailors/update/:id" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Updatetrailors /><Footeradmin /></div>} />
        <Route path="/trailerbulk" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Trailerbulk /><Footeradmin /></div>} />
        <Route path="/trucks" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Trucks /><Footeradmin /></div>} />
        <Route path="/truckbulk" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Truckbulk /><Footeradmin /></div>} />
        <Route path="/trucks/create" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Createtrucks /><Footeradmin /></div>} />
        <Route path="/trucks/update/:id" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Updatetrucks /><Footeradmin /></div>} />
        <Route path="/trucks/performance" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><TruckPerformance /><Footeradmin /></div>} />
        <Route path="/owners" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Owners /><Footeradmin /></div>} />
        <Route path="/owners/create" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Createowners /><Footeradmin /></div>} />
        <Route path="/owners/update/:id" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Updateowners /><Footeradmin /></div>} />
        <Route path="/ownerbulkupload" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Ownerbulk /><Footeradmin /></div>} />
        <Route path="/drivers" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Drivers /><Footeradmin /></div>} />
        <Route path="/drivers/listing" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><DriverListing /><Footeradmin /></div>} />
        <Route path="/drivers/hos/:id" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><DriverHOS /><Footeradmin /></div>} />
        <Route path="/drivers/create" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Createdrivers /><Footeradmin /></div>} />
        <Route path="/drivers/update/:id" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Updatedrivers /><Footeradmin /></div>} />
        <Route path="/drivers/performance" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><PerformanceDashboard /><Footeradmin /></div>} />
        <Route path="/drivers/notifications" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><NotificationConfig /><Footeradmin /></div>} />

        <Route path="/fleets" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Fleets /><Footeradmin /></div>} />
        <Route path="/fleets/create" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Createfleets /><Footeradmin /></div>} />
        <Route path="/fleets/update/:id" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Updatefleets /><Footeradmin /></div>} />
        <Route path="/employees" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Employees /><Footeradmin /></div>} />
        <Route path="/employees/create" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Createemployees /><Footeradmin /></div>} />
        <Route path="/employees/update/:id" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Updateemployees /><Footeradmin /></div>} />
        <Route path="/vendors" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Vendors /><Footeradmin /></div>} />
        <Route path="/vendors/create" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Createvendors /><Footeradmin /></div>} />
        <Route path="/vendors/update/:id" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Updatevendors /><Footeradmin /></div>} />
        <Route path="/carriers" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><CarrierManagementCenter /><Footeradmin /></div>} />
        <Route path="/carriers/create" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Createcarriers /><Footeradmin /></div>} />
        <Route path="/carriers/update/:id" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Updatecarriers /><Footeradmin /></div>} />
        <Route path="/carriers/updateupload" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Updatecarriersupload /><Footeradmin /></div>} />
        <Route path="/carriers/autosuspend" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><AutoSuspendCarriers /><Footeradmin /></div>} />
        <Route path="/yards" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Yardsdata /><Footeradmin /></div>} />
        <Route path="/customers" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Customers /><Footeradmin /></div>} />
        <Route path="/customers/create" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Createcustomer /><Footeradmin /></div>} />
        <Route path="/customers/update/:id" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Updatecustomer /><Footeradmin /></div>} />
        <Route path="/factorings" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Factorings /><Footeradmin /></div>} />
        <Route path="/factorings/create" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Createfactorings /><Footeradmin /></div>} />
        <Route path="/factorings/update/:id" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Updatefactorings /><Footeradmin /></div>} />
        <Route path="/brokers" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Brokers /><Footeradmin /></div>} />
        <Route path="/brokers/create" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Createbrokers /><Footeradmin /></div>} />
        <Route path="/brokers/update/:id" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Updatebrokers /><Footeradmin /></div>} />
        <Route path="/importers" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Importers /><Footeradmin /></div>} />
        <Route path="/importers/create" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Createimporters /><Footeradmin /></div>} />
        <Route path="/importers/update/:id" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Updateimporters /><Footeradmin /></div>} />
        <Route path="/extracharges" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Extracharges /><Footeradmin /></div>} />
        <Route path="/extracharges/create" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Createextracharges /><Footeradmin /></div>} />
        <Route path="/extracharges/update/:id" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Updateextracharges /><Footeradmin /></div>} />
        <Route path="/terms" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Terms /><Footeradmin /></div>} />
        <Route path="/terms/create" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Createterms /><Footeradmin /></div>} />
        <Route path="/terms/update/:id" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Updateterms /><Footeradmin /></div>} />
        <Route path="/mtypes" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Mtypes /><Footeradmin /></div>} />
        <Route path="/mtypes/create" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Createmtypes /><Footeradmin /></div>} />
        <Route path="/mtypes/update/:id" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Updatemtype /><Footeradmin /></div>} />
        <Route path="/discounttypes" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Discounttypes /><Footeradmin /></div>} />
        <Route path="/discounttypes/create" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Creatediscounttypes /><Footeradmin /></div>} />
        <Route path="/discounttypes/update/:id" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Updatediscounttypes /><Footeradmin /></div>} />
        <Route path="/mplans" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Mplans /><Footeradmin /></div>} />
        <Route path="/mplans/create" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Createmplans /><Footeradmin /></div>} />
        <Route path="/mplans/update/:id" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Updatemplans /><Footeradmin /></div>} />
        <Route path="/doctypes" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Doctypes /><Footeradmin /></div>} />
        <Route path="/doctypes/create" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Createdoctypes /><Footeradmin /></div>} />
        <Route path="/doctypes/update/:id" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Updatedoctypes /><Footeradmin /></div>} />
        <Route path="/ads" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Ads /><Footeradmin /></div>} />
        <Route path="/ads/create" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Createads /><Footeradmin /></div>} />
        <Route path="/ads/update/:id" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Updateads /><Footeradmin /></div>} />
        <Route path="/etypes" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Etypes /><Footeradmin /></div>} />
        <Route path="/etypes/create" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Createetypes /><Footeradmin /></div>} />
        <Route path="/etypes/update/:id" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Updateetypes /><Footeradmin /></div>} />
        <Route path="/itypes" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Itypes /><Footeradmin /></div>} />
        <Route path="/itypes/create" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Createitypes /><Footeradmin /></div>} />
        <Route path="/itypes/update/:id" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Updateitypes /><Footeradmin /></div>} />
        <Route path="/eqptypes" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Eqptypes /><Footeradmin /></div>} />
        <Route path="/eqptypes/create" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Createeqptypes /><Footeradmin /></div>} />
        <Route path="/eqptypes/update/:id" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Updateeqptypes /><Footeradmin /></div>} />
        <Route path="/locations" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Location /><Footeradmin /></div>} />
        <Route path="/locations/create" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Createlocation /><Footeradmin /></div>} />
        <Route path="/locations/update/:id" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><UpdateLocation /><Footeradmin /></div>} />
        <Route path="/users/setting" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Userinfoset /><Footeradmin /></div>} />
        <Route path="/financeManager" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><FinanceManager /><Footeradmin /></div>} />
        <Route path="/getOrderincome" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><OrderIncomeList /><Footeradmin /></div>} />
        <Route path="/ordertripIncome" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><OrderTripIncomeList /><Footeradmin /></div>} />
        <Route path="/getexpense" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Expense /><Footeradmin /></div>} />
        <Route path="/gettripIncome" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><TripIncome /><Footeradmin /></div>} />
        <Route path="/iftalist" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Iftalisting /><Footeradmin /></div>} />
        <Route path="/ifta" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Ifta /><Footeradmin /></div>} />
        <Route path="/ifta/mileage" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><IftaMileageCalculation /><Footeradmin /></div>} />
        <Route path="/ifta/fuel" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><IftaFuelCalculation /><Footeradmin /></div>} />
        <Route path="/ifta/validation" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><IftaValidation /><Footeradmin /></div>} />
        <Route path="/ifta/report" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><IftaFinalReport /><Footeradmin /></div>} />
        <Route path="/borderconnect/acetripform" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><AceTripForm /><Footeradmin /></div>} />
        <Route path="/borderconnect/acitripform" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><AciTripForm /><Footeradmin /></div>} />
        <Route path="/customs/review" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><CustomsReviewWorkspace /><Footeradmin /></div>} />
        <Route path="/customs/submissions" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><SubmissionSheet /><Footeradmin /></div>} />
        <Route path="/custompage" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><CustomPaperwork /><Footeradmin /></div>} />
        <Route path="/listcoversheet" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><ListCoversheet /><Footeradmin /></div>} />
        <Route path="/revenuerxpenseslist" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><RevenueExpensesList /><Footeradmin /></div>} />
        <Route path="/accountspayablereceivablelist" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><AccountsPayableReceivableList /><Footeradmin /></div>} />
        <Route path="/locationIncomelist" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><LocationIncomeList /><Footeradmin /></div>} />
        <Route path="/driverbulkupload" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><Bulkuploaddriver /><Footeradmin /></div>} />
        <Route path="/eldDailyLogs" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><EldDailyLogs /><Footeradmin /></div>} />
        <Route path="/truckcompliancechecklist" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><TruckComplianceChecklist /><Footeradmin /></div>} />
        <Route path="/truckexpirychecklist" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><TruckExpiryChecklist /><Footeradmin /></div>} />
        <Route path="/ocrexpensestable" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><OcrExpensesTable /><Footeradmin /></div>} />
        <Route path="/maintenance" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><MaintenanceOverview /><Footeradmin /></div>} />
        <Route path="/maintenance/records" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><MaintenanceRecords /><Footeradmin /></div>} />
        <Route path="/maintenance/defects" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><MaintenanceDefects /><Footeradmin /></div>} />
        <Route path="/maintenance/schedules" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><MaintenanceSchedules /><Footeradmin /></div>} />
        <Route path="/truckfaults" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><TruckFaults /><Footeradmin /></div>} />
        <Route path="/ownerfleetsummary" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><OwnerFleetSummary /><Footeradmin /></div>} />
        <Route path="/elddashboard" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><EldDashboard /><Footeradmin /></div>} />
        <Route path="/trips/split/:tripId" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><SplitTripCityHighway /><Footeradmin /></div>} />
        <Route path="/trips/add-stop/:tripId" element={<div className="skin-blue sidebar-mini"><AdminLayout /><Adminheader /><AddAdditionalStop /><Footeradmin /></div>} />
        </Route>
        {/*end admin panel */}


        {/* driver */}
        <Route element={<ProtectedRoute allowedRoles={['driver']} redirectTo="/driver-login" />}>
        <Route path="/driver/time-off" element={<div className="skin-blue sidebar-mini"><Driverheader /><DriverLeave /></div>} />
        <Route path="/driverdashboard" element={<div className="skin-blue sidebar-mini"><Driverheader /><DriverDashboard /></div>} />
        <Route path="/driverincome" element={<div className="skin-blue sidebar-mini"><Driverheader /><Income /></div>} />
        <Route path="/drivertrip" element={<div className="skin-blue sidebar-mini"><Driverheader /><TripDriverlist /></div>} />
        <Route path="/startduty" element={<div className="skin-blue sidebar-mini"><Driverheader /><TripForm /></div>} />
        <Route path="/stopduty" element={<div className="skin-blue sidebar-mini"><Driverheader /><OffDutyButton /></div>} />
        <Route path="/dutylist" element={<div className="skin-blue sidebar-mini"><Driverheader /><Dutylist /></div>} />
        <Route path="/dutychart/:tid" element={<div className="skin-blue sidebar-mini"><Driverheader /><Dutychart /></div>} />
        <Route path="/triprecalculation" element={<div className="skin-blue sidebar-mini"><Driverheader /><TripRecalculateForm /></div>} />
        <Route path="/tripstatus/:tripId" element={<div className="skin-blue sidebar-mini"><Driverheader /><TripStatusForm /></div>} />
        <Route path="/tripdetails" element={<div className="skin-blue sidebar-mini"><Driverheader /><TripDetails /></div>} />
        <Route path="/driver/navigation/:tripId" element={<div className="skin-blue sidebar-mini"><Driverheader /><TruckNavigation /></div>} />
        <Route path="/driver/eld" element={<div className="skin-blue sidebar-mini"><Driverheader /><DailyLogbook /></div>} />
        <Route path="/driver/eld-device" element={<div className="skin-blue sidebar-mini"><Driverheader /><NativeDriverRecorder /></div>} />
        <Route path="/logs" element={<div className="skin-blue sidebar-mini"><Driverheader /><DailyLogbook /></div>} />
        <Route path="/daily-log-detail" element={<div className="skin-blue sidebar-mini"><Driverheader /><DailyLogDetail /></div>} />
        <Route path="/livelocation" element={<div className="skin-blue sidebar-mini"><Driverheader /><LiveLocationMap /></div>} />
        <Route path="/expense" element={<div className="skin-blue sidebar-mini"><Driverheader /><ExpenseManager /></div>} />
        <Route path="/drivercustompaper" element={<div className="skin-blue sidebar-mini"><Driverheader /><DriverCustomPaperwork /></div>} />
        </Route>

        {/*end driver */}

        <Route path="*" element={<><WebsiteLayout /><Header /><NotFound /><Footer /></>} />
      </Routes></Suspense></DriverRecorderProvider>


    </>
  );
}

export default App;
