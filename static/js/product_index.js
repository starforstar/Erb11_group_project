
   // 1. Ensure all videos autoplay properly (muted is required by browsers for autoplay)
    document.querySelectorAll("video").forEach((video) => {
      video.muted = true;
      const playPromise = video.play();
      if (playPromise !== undefined) {
        playPromise.catch(() => {
          // Autoplay was blocked; video will still play when user clicks it
        });
      }
    });

    // 2. Exact 1/4 Quadrant Aspect Ratio Sync (50% natural width x 50% natural height)
    document.querySelectorAll(".card-media img.crop-quarter").forEach((img) => {
      const syncQuarterAspect = () => {
        if (!img.naturalWidth || !img.naturalHeight) return;
        const halfW = img.naturalWidth * 0.5;
        const halfH = img.naturalHeight * 0.5;
        img.parentElement.style.aspectRatio = `${halfW} / ${halfH}`;
      };

      if (img.complete) {
        syncQuarterAspect();
      } else {
        img.addEventListener("load", syncQuarterAspect);
      }
    });

    // 3. Manual Slider Navigation Buttons
    function scrollSlider(sliderId, direction) {
      const track = document.getElementById(sliderId);
      if (!track) return;
      const scrollAmount = 268 * 2;
      track.scrollBy({
        left: direction * scrollAmount,
        behavior: "smooth"
      });
    }

    // 4. Faster, Smooth Automatic Continuous Slider Animation (Pauses on Hover & Touch)
    document.querySelectorAll(".slider-track.auto-slide").forEach((track) => {
      let isPaused = false;
      let direction = 1;
      const speed = 1.05; // Pixels per frame (increase to 4 or 5 for even faster)

      track.addEventListener("mouseenter", () => { isPaused = true; });
      track.addEventListener("mouseleave", () => { isPaused = false; });
      track.addEventListener("touchstart", () => { isPaused = true; }, { passive: true });
      track.addEventListener("touchend", () => { isPaused = false; });

      setInterval(() => {
        if (isPaused) return;
        const maxScroll = track.scrollWidth - track.clientWidth;
        if (maxScroll <= 0) return;

        if (track.scrollLeft >= maxScroll - 2) {
          direction = -1;
        } else if (track.scrollLeft <= 2) {
          direction = 1;
        }
        track.scrollLeft += direction * speed;
      }, 16);
    });

    // 5. Scroll-Triggered Section Fade-In Animation
    const sectionObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
          }
        });
      },
      { threshold: 0.12 }
    );

    document.querySelectorAll(".showcase-section").forEach((section) => {
      sectionObserver.observe(section);
    });
