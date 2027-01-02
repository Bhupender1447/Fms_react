import React, {useEffect, useRef } from "react";
import { NavLink } from "react-router-dom";

const Alllogin = () => {
  const sectionRef = useRef(null);

  // Bubble effect on mouse move
  useEffect(() => {
    const section = sectionRef.current;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    const timers = new Set();
    let lastBubble = -Infinity;

    const handleMouseMove = (e) => {
      const now = performance.now();
      if (document.hidden || e.target.closest(".login-card") || now - lastBubble < 80 || timers.size >= 12) return;
      lastBubble = now;

      const bubblelogin = document.createElement("div");
      bubblelogin.classList.add("bubblelogin");
      bubblelogin.style.left = e.clientX + "px";
      bubblelogin.style.top = e.clientY + "px";
      section.appendChild(bubblelogin);

      const timer = setTimeout(() => {
        timers.delete(timer);
        if (bubblelogin.parentNode === section) {
          section.removeChild(bubblelogin);
        }
      }, 800);
      timers.add(timer);
    };

    if (section) {
      section.addEventListener("mousemove", handleMouseMove, { passive: true });
    }

    return () => {
      if (section) {
        section.removeEventListener("mousemove", handleMouseMove);
        section.querySelectorAll('.bubblelogin').forEach(bubble => bubble.remove());
      }
      timers.forEach(clearTimeout);
    };
  }, []);

  // Create floating bubbles
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    const createFloatingBubbles = () => {
      const container = document.getElementById("login-bg");
      if (!container) return;

      // Clear existing bubbles
      const existingBubbles = container.querySelectorAll(".floating-bubble");
      existingBubbles.forEach((bubble) => bubble.remove());

      for (let i = 0; i < 20; i++) {
        const bubble = document.createElement("div");
        bubble.classList.add("floating-bubble");

        const size = Math.random() * 60 + 20; // 20px - 80px
        bubble.style.width = `${size}px`;
        bubble.style.height = `${size}px`;
        bubble.style.left = `${Math.random() * 100}%`;
        bubble.style.animationDuration = `${8 + Math.random() * 10}s`;
        bubble.style.animationDelay = `${Math.random() * 5}s`;
        container.appendChild(bubble);
      }
    };

    createFloatingBubbles();
    const container = sectionRef.current;
    return () => container?.querySelectorAll('.floating-bubble').forEach(bubble => bubble.remove());
  }, []);



  const loginCards = [
    {
      title: "Staff workspace",
      description: "Administration, dispatch, finance, and fleet operations",
      type: "internal",
      link: "/admin-login",
      icon: "fa-users",
    },
    {
      title: "Driver workspace",
      description: "Assigned trips, workflow, evidence, HOS, and navigation",
      type: "external",
      link: "/driver-login",
      icon: "fa-truck",
    },
    {
      title: "Agent workspace",
      description: "Company orders, dispatch support, and reporting",
      type: "internal",
      link: "/agents-login",
      icon: "fa-user-tie",
    },
  ];

  return (
    <>
      <section className="login-card-section" id="login-bg" ref={sectionRef}>
        <div className="container">
          <h1 className="login-title">Login</h1>

          {/* Login Cards */}
          <div className="row login-sections">
            {loginCards.map((card, index) => (
                <div key={card.link} className="col-md-4 mb-4">
                  <NavLink
                    to={card.link}
                    className="login-card-link"
                    aria-label={`${card.title}: ${card.description}`}
                    style={{ textDecoration: "none" }}
                  >
                    <div className="login-card text-center main-login-hover">
                      <div className="card-icon">
                        <i
                          className={`fas ${
                            index === 0
                              ? "fa-users"
                              : index === 1
                              ? "fa-truck"
                              : "fa-user-tie"
                          }`}
                        ></i>
                      </div>
                      <h3>{card.title}</h3>
                      <p className="card-description">{card.description}</p>
                      <span className="card-action-btn">
                        Access Portal <i className="fas fa-arrow-right"></i>
                      </span>
                    </div>
                  </NavLink>
                </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
};

export default Alllogin;
