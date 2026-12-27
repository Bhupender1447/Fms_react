import React, { useEffect } from "react";
import { acquireStylesheets, loadLayoutScript } from "./design-system/layoutStyles";

const AdminLayout = ({ children }) => {
  useEffect(() => {
    // ------------------ CSS LOAD ------------------
    const cssLinks = [
      "https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Space+Grotesk:wght@500;600;700&display=swap",
      `${process.env.PUBLIC_URL}/css/bootstrap.css`,
      `${process.env.PUBLIC_URL}/bower_components/font-awesome/css/font-awesome.min.css`,
      `${process.env.PUBLIC_URL}/bower_components/Ionicons/css/ionicons.min.css`,
      `${process.env.PUBLIC_URL}/dist/css/AdminLTE.min.css`,
      `${process.env.PUBLIC_URL}/dist/css/skins/_all-skins.min.css`,
      `${process.env.PUBLIC_URL}/bower_components/bootstrap-datepicker/dist/css/bootstrap-datepicker.min.css`,
      `${process.env.PUBLIC_URL}/bower_components/bootstrap-daterangepicker/daterangepicker.css`,
      `${process.env.PUBLIC_URL}/plugins/bootstrap-wysihtml5/bootstrap3-wysihtml5.min.css`,
      `${process.env.PUBLIC_URL}/bower_components/datatables.net-bs/css/dataTables.bootstrap.min.css`,
      `${process.env.PUBLIC_URL}/bower_components/select2/dist/css/select2.min.css`,
      `${process.env.PUBLIC_URL}/plugins/fileinput/fileinput.min.css`,
      `${process.env.PUBLIC_URL}/css/style.css`,
      `${process.env.PUBLIC_URL}/css/responsive.css`,
      `${process.env.PUBLIC_URL}/css/admin-modern.css`,
      `${process.env.PUBLIC_URL}/css/isovia-brand.css`,
      `${process.env.PUBLIC_URL}/css/isovia-experience.css`,
    ];

    const releaseStyles = acquireStylesheets(cssLinks, 'operational');
    let active = true;
    const loadScript = (src) => active ? loadLayoutScript(src) : Promise.reject(new Error('Layout unmounted'));

    const loadScripts = async () => {
      try {
        // jQuery first
        await loadScript(`${process.env.PUBLIC_URL}/bower_components/jquery/dist/jquery.min.js`);

        // Bootstrap
        await loadScript(`${process.env.PUBLIC_URL}/bower_components/bootstrap/dist/js/bootstrap.min.js`);

        // ------------------ DataTables FIX ------------------
        // 1. Load DataTables core
        await loadScript(
          `${process.env.PUBLIC_URL}/bower_components/datatables.net/js/jquery.dataTables.min.js`
        );

        // 2. Load DataTables Bootstrap adapter
        await loadScript(
          `${process.env.PUBLIC_URL}/bower_components/datatables.net-bs/js/dataTables.bootstrap.min.js`
        );
        // ----------------------------------------------------

        // Remaining scripts (order doesn't matter now)
        const remainingScripts = [
          `${process.env.PUBLIC_URL}/bower_components/moment/min/moment.min.js`,
          `${process.env.PUBLIC_URL}/bower_components/bootstrap-daterangepicker/daterangepicker.js`,
          `${process.env.PUBLIC_URL}/bower_components/bootstrap-datepicker/dist/js/bootstrap-datepicker.min.js`,
          `${process.env.PUBLIC_URL}/plugins/bootstrap-wysihtml5/bootstrap3-wysihtml5.all.min.js`,
          `${process.env.PUBLIC_URL}/bower_components/jquery-slimscroll/jquery.slimscroll.min.js`,
          `${process.env.PUBLIC_URL}/bower_components/fastclick/lib/fastclick.js`,
          `${process.env.PUBLIC_URL}/plugins/fileinput/fileinput.min.js`,
          `${process.env.PUBLIC_URL}/bower_components/select2/dist/js/select2.full.min.js`,
          `${process.env.PUBLIC_URL}/dist/js/adminlte.min.js`,
          "https://cdn.jsdelivr.net/npm/bootstrap@5.3.0-alpha3/dist/js/bootstrap.bundle.min.js",
        ];

        for (const src of remainingScripts) {
          await loadScript(src);
        }
      } catch (error) {
        if (active) console.error("Error loading scripts:", error);
      }
    };

    loadScripts();

    return () => { active = false; releaseStyles(); };
  }, []);

  return <div className="admin-layout">{children}</div>;
};

export default AdminLayout;
