import type { Locale } from "./locale"

type Copy = {
  title: string
  scenario: string
  objective: string
  constraints: string | null
}

type Source = Copy & {
  slug?: string | null
  source_slug?: string | null
  viewport: string
  template_html: string | null
  template_css: string | null
}

type Revision = {
  source: Source & { slug: string }
  en: Copy & { starter: string }
}

// Only reviewed revisions belong here. Never infer a translation from the title.
const travelNav = {
  es: {
    "title": "Navegación Móvil para App de Viajes",
    "scenario": "Estás diseñando la navegación móvil de \"Roamly\", una app de planificación de viajes. La app tiene 5 secciones principales: Explorar, Viajes, Guardados, Mensajes y Perfil. La marca es aventurera pero limpia — piensa en tonos cálidos e iconografía clara.",
    "objective": "Crea una barra de navegación inferior con 5 items. Cada item debe tener un icono (usa emoji o formas simples) y una etiqueta. Un item debe aparecer como \"activo\". La navegación debe sentirse nativa y pulida.",
    "constraints": "Solo viewport móvil. Sin JavaScript. Debe incluir 5 items de navegación con iconos y etiquetas. Un item debe estar visualmente activo. Fijado al fondo de la pantalla. Se recomienda usar clases de Tailwind."
  },
  en: {
    "title": "Mobile Navigation for a Travel App",
    "scenario": "Design the mobile navigation for Roamly, a trip planner with five sections — Explore, Trips, Saved, Messages and Profile. Give its adventurous, uncluttered brand warm colors and clear icons.",
    "objective": "Build a polished, native-feeling bottom bar with five labeled icons. Use emoji or simple shapes and show one item as active.",
    "constraints": "Mobile only. Fix the bar to the bottom and clearly mark one of the five labeled icons as active. No JavaScript. Tailwind classes are encouraged.",
    "starter": "Add your navigation here."
  },
}

const musicLogin = {
  es: {
    "title": "Formulario de Login para App de Música",
    "scenario": "Estás diseñando la pantalla de login de \"Wavvy\", una app de streaming de música dirigida a jóvenes (18-30). La marca es moderna, vibrante y minimal. Los usuarios deben sentirse invitados a iniciar sesión rápidamente.",
    "objective": "Crea un formulario de login móvil con campos de email y contraseña, un botón \"Iniciar sesión\" y un enlace \"Registrarse\". Incluye el logo/nombre de la app arriba. El formulario debe sentirse limpio, moderno y acorde a la marca.",
    "constraints": "Solo viewport móvil. Sin JavaScript. Debe incluir: logo/nombre de la app, input de email, input de contraseña, botón de inicio de sesión, enlace de registro. Se recomienda usar clases de Tailwind."
  },
  en: {
    "title": "Sign-in Form for a Music App",
    "scenario": "Design the sign-in screen for Wavvy, a music streaming app for people aged 18–30. Its modern, vibrant, minimalist brand should make signing in feel quick and inviting.",
    "objective": "Create a clean, on-brand mobile form with the app name or logo at the top, email and password fields, a Sign in button and a Sign up link.",
    "constraints": "Mobile only. Include the app name or logo, both fields, the sign-in button and the registration link. No JavaScript. Tailwind classes are encouraged.",
    "starter": "Add your sign-in form here."
  },
}

const onboardingScreen = {
  es: {
    "title": "Pantalla de Onboarding",
    "scenario": "Estás diseñando la primera pantalla de onboarding de \"Savvy\", una app de finanzas personales. Es el primer contacto del usuario con la app — debe explicar el valor en segundos y motivar a continuar.",
    "objective": "Crea una pantalla de onboarding con ilustración placeholder, título impactante, descripción breve, indicador de pasos (1 de 3) y botón \"Siguiente\". Debe sentirse moderna y confiable.",
    "constraints": "Solo viewport móvil. Sin JavaScript. Debe incluir: ilustración, título, descripción, indicador de pasos, botón. Se recomienda usar clases de Tailwind."
  },
  en: {
    "title": "Onboarding Screen",
    "scenario": "Design the first screen for Savvy, a personal finance app. Show its value in seconds and encourage new users to continue.",
    "objective": "Create a modern, trustworthy introduction with a placeholder illustration, strong headline, short description, step indicator (1 of 3) and Next button.",
    "constraints": "Mobile only. Include the illustration, heading, description, step indicator and button. No JavaScript. Tailwind classes are encouraged.",
    "starter": "Add your onboarding screen here. Heading — Welcome."
  },
}

const taskList = {
  es: {
    "title": "Lista de Tareas con Estados",
    "scenario": "Estás diseñando la vista principal de \"Dooly\", una app de productividad personal. Los usuarios necesitan ver sus tareas del día con diferentes estados: pendiente, en progreso y completada.",
    "objective": "Crea una lista de 5-6 tareas con diferentes estados visuales. Cada tarea debe mostrar título, estado (con color/icono diferente) y prioridad. Incluye un header con fecha y contador de tareas.",
    "constraints": "Solo viewport móvil. Sin JavaScript. Debe incluir: header con fecha, lista de tareas con estados diferenciados visualmente. Se recomienda usar clases de Tailwind."
  },
  en: {
    "title": "Task List with Statuses",
    "scenario": "Design the main view for Dooly, a personal productivity app. Users need to distinguish pending, in-progress and completed tasks for today.",
    "objective": "List five or six tasks with a title, priority and a distinct color or icon for each status. Show the date and task count in the header.",
    "constraints": "Mobile only. Include a dated header and a task list with visually distinct statuses. No JavaScript. Tailwind classes are encouraged.",
    "starter": "Add your task list here. Heading — My tasks."
  },
}

const userProfile = {
  es: {
    "title": "Perfil de Usuario Minimalista",
    "scenario": "Estás diseñando la vista de perfil de \"Fitly\", una app de fitness. El perfil debe mostrar la información esencial del usuario y sus estadísticas de actividad de forma clara y motivadora.",
    "objective": "Crea una vista de perfil con avatar, nombre, bio corta, 3 estadísticas (entrenamientos, racha, nivel) y un botón de editar perfil. Debe sentirse limpio y deportivo.",
    "constraints": "Solo viewport móvil. Sin JavaScript. Debe incluir: avatar, nombre, bio, estadísticas, botón editar. Se recomienda usar clases de Tailwind."
  },
  en: {
    "title": "Minimalist User Profile",
    "scenario": "Design the profile for Fitly, a fitness app. Present essential user details and activity stats in a clear, motivating way.",
    "objective": "Create a clean, sporty profile with an avatar, name, short bio, three stats (workouts, streak and level) and an Edit profile button.",
    "constraints": "Mobile only. Include the avatar, name, bio, stats and edit button. No JavaScript. Tailwind classes are encouraged.",
    "starter": "Add your user profile here. Heading — Profile."
  },
}

const notificationBanner = {
  es: {
    "title": "Banner de Notificación",
    "scenario": "Estás diseñando un banner de notificación para \"Codebase\", una plataforma de cursos de programación. Necesitan avisar a los usuarios de una oferta especial del 50% de descuento que expira pronto. El banner debe ser visible pero no invasivo.",
    "objective": "Crea un banner de notificación fijo en la parte superior con mensaje de oferta, temporizador visual, botón de acción y botón de cerrar. Debe ser llamativo sin ser molesto.",
    "constraints": "Viewport desktop. Sin JavaScript. Debe incluir: mensaje, CTA, botón cerrar. Se recomienda usar clases de Tailwind."
  },
  en: {
    "title": "Notification Banner",
    "scenario": "Codebase, a programming course platform, needs a visible, unobtrusive banner for a 50% discount that ends soon.",
    "objective": "Design an eye-catching banner fixed to the top with the offer, a visual countdown, an action button and a close button.",
    "constraints": "Desktop. Include the message, call to action and close button. No JavaScript. Tailwind classes are encouraged.",
    "starter": "Add your notification banner here. Offer — 50% off."
  },
}

const productCard = {
  es: {
    "title": "Tarjeta de Producto E-commerce",
    "scenario": "Estás diseñando una tarjeta de producto para \"Nørd\", una tienda online de gadgets y tecnología. La marca es minimalista, premium y funcional. El usuario debe poder ver el producto, precio y añadirlo al carrito de un vistazo.",
    "objective": "Crea una tarjeta de producto con imagen placeholder, nombre del producto, precio, badge de descuento opcional y botón \"Añadir al carrito\". Debe sentirse premium y limpia.",
    "constraints": "Viewport móvil. Sin JavaScript. Debe incluir: imagen placeholder, nombre, precio, botón CTA. Se recomienda usar clases de Tailwind."
  },
  en: {
    "title": "E-commerce Product Card",
    "scenario": "Design a card for Nørd, an online gadget and technology store with a minimalist, premium, functional brand. Shoppers should see the product, price and cart action at a glance.",
    "objective": "Create a clean, premium card with an image placeholder, product name, price, optional discount badge and Add to cart button.",
    "constraints": "Mobile. Include a placeholder image, name, price and action button. No JavaScript. Tailwind classes are encouraged.",
    "starter": "Add your product card here. Heading — Product."
  },
}

const saasPricing = {
  es: {
    "title": "Página de Precios SaaS",
    "scenario": "Estás diseñando la sección de precios de \"Stackly\", un SaaS de gestión de proyectos. Ofrecen tres planes: Gratis, Pro ($12/mes) y Team ($29/mes por usuario). La marca es profesional, confiable y limpia. El objetivo es que Pro sea la opción obvia.",
    "objective": "Crea una sección de precios con tres tarjetas de plan lado a lado. Cada tarjeta debe mostrar: nombre del plan, precio, lista de características (4-5 items) y un botón CTA. El plan Pro debe estar visualmente destacado como la opción recomendada.",
    "constraints": "Viewport de escritorio. Sin JavaScript. Debe incluir tres tarjetas con nombre, precio, características y CTA. El plan Pro debe distinguirse visualmente. Se recomienda usar clases de Tailwind."
  },
  en: {
    "title": "SaaS Pricing Page",
    "scenario": "Design pricing for Stackly, professional project management software with a clean, trustworthy brand. Make Pro the obvious choice among Free, Pro ($12/month) and Team ($29/month per user).",
    "objective": "Place three plan cards side by side. Give each a name, price, four or five features and an action button. Highlight Pro as recommended.",
    "constraints": "Desktop. Include all three cards with names, prices, features and actions. Make Pro visually distinct. No JavaScript. Tailwind classes are encouraged.",
    "starter": ""
  },
}

const creative404 = {
  es: {
    "title": "Pantalla de Error 404 Creativa",
    "scenario": "Estás diseñando la página de error 404 de \"Glitch\", una plataforma de comunidades para gamers. El usuario llegó a una URL que no existe. En vez de frustrarlo, la página debe sorprenderlo, sacarle una sonrisa y guiarlo de vuelta.",
    "objective": "Crea una pantalla 404 con personalidad: un elemento visual llamativo (ilustración, composición, ASCII art…), un mensaje con toque de humor, y un botón CTA para volver al inicio. Puntos extra por creatividad y coherencia con la marca gamer.",
    "constraints": "Solo viewport móvil. Sin JavaScript. Debe incluir: código 404 visible, mensaje creativo, elemento visual, botón CTA de vuelta. Se recomienda usar clases de Tailwind."
  },
  en: {
    "title": "Creative 404 Error Screen",
    "scenario": "Design the missing-page experience for Glitch, a gaming community platform. Surprise visitors, make them smile and guide them back from an invalid URL.",
    "objective": "Give the 404 screen personality with a striking illustration, composition or ASCII art, a humorous message and a home button. Creativity and a consistent gaming identity earn extra points.",
    "constraints": "Mobile only. Show 404, a creative message, a visual element and a return button. No JavaScript. Tailwind classes are encouraged.",
    "starter": "Add your creative design here."
  },
}

const settingsPanel = {
  es: {
    "title": "Panel de Configuración",
    "scenario": "Estás diseñando el panel de configuración de cuenta de \"Flux\", una plataforma de productividad para freelancers. El usuario necesita gestionar sus preferencias de notificaciones, idioma y tema (claro/oscuro) de forma clara y organizada.",
    "objective": "Crea un panel de configuración con al menos 3 secciones (notificaciones, idioma, tema) usando toggles, selects o radio buttons representados visualmente. Incluye un sidebar de navegación con las secciones y un botón \"Guardar cambios\".",
    "constraints": "Solo viewport desktop. Sin JavaScript. Debe incluir: sidebar de navegación, al menos 3 secciones de configuración, controles visuales (toggles/selects), botón de guardar. Se recomienda usar clases de Tailwind."
  },
  en: {
    "title": "Settings Panel",
    "scenario": "Design account settings for Flux, a productivity platform for freelancers. Organize notification, language and theme (light/dark) preferences clearly.",
    "objective": "Create at least three sections for notifications, language and theme. Represent controls with switches, selects or radio buttons. Add sidebar navigation and a Save changes button.",
    "constraints": "Desktop only. Include a sidebar, at least three settings sections, visible controls and a save button. No JavaScript. Tailwind classes are encouraged.",
    "starter": "Add your settings panel here. Heading — Settings."
  },
}

const recipeCard = {
  es: {
    "title": "Card de Receta de Cocina",
    "scenario": "Estás diseñando una card de receta para \"Sazón\", una app de cocina casera. El usuario está explorando recetas y necesita ver de un vistazo la info clave antes de decidir si la prepara: foto, tiempo, dificultad e ingredientes principales.",
    "objective": "Crea una card de receta que muestre: imagen placeholder, nombre del plato (\"Pasta al pesto casero\"), tiempo de preparación (25 min), dificultad (Fácil), lista corta de ingredientes (4-5) y un botón \"Ver receta\". Debe sentirse apetecible y escaneable.",
    "constraints": "Solo viewport móvil. Sin JavaScript. Debe incluir: imagen, nombre, tiempo, dificultad, ingredientes, CTA. Se recomienda usar clases de Tailwind."
  },
  en: {
    "title": "Recipe Card",
    "scenario": "Design a recipe card for Sazón, a home cooking app. Help cooks decide what to make by showing a photo, time, difficulty and main ingredients at a glance.",
    "objective": "Create an appetizing, scannable card for Homemade Pesto Pasta with a placeholder image, prep time (25 min), difficulty (Easy), four or five ingredients and a View recipe button.",
    "constraints": "Mobile only. Include an image, name, time, difficulty, ingredients and action button. No JavaScript. Tailwind classes are encouraged.",
    "starter": "Add your recipe card here. Heading — Homemade Pesto Pasta."
  },
}

const contactForm = {
  es: {
    "title": "Formulario de Contacto",
    "scenario": "Estás diseñando la página de contacto de \"Sol Studio\", una agencia de diseño digital. Los clientes potenciales necesitan enviar consultas sobre proyectos. La página debe reflejar profesionalismo y hacer que el proceso se sienta sencillo.",
    "objective": "Crea un formulario de contacto con: campos de nombre, email, asunto y mensaje, un botón \"Enviar\" y datos de contacto alternativos (email, teléfono). Debe sentirse profesional y accesible.",
    "constraints": "Solo viewport desktop. Sin JavaScript. Debe incluir: 4 campos de formulario, botón de envío, información de contacto alternativa. Se recomienda usar clases de Tailwind."
  },
  en: {
    "title": "Contact Form",
    "scenario": "Design the contact page for Sol Studio, a digital design agency. Make project inquiries straightforward and professional for potential clients.",
    "objective": "Build an accessible, professional form with name, email, subject and message fields, a Send button and alternative contact details (email and phone).",
    "constraints": "Desktop only. Include four fields, a submit button and alternative contact information. No JavaScript. Tailwind classes are encouraged.",
    "starter": "Add your contact form here."
  },
}

const landingHero = {
  es: {
    "title": "Hero de Landing Page",
    "scenario": "Estás diseñando el hero (above the fold) de la landing page móvil de \"Breeze\", una app de meditación y bienestar. El objetivo es captar la atención del usuario en los primeros 3 segundos y llevarlo a descargar la app.",
    "objective": "Crea la sección hero de una landing móvil con: headline impactante, subtítulo breve, botón CTA de descarga y un elemento visual (ilustración placeholder o composición con formas). Debe transmitir calma y claridad.",
    "constraints": "Solo viewport móvil. Sin JavaScript. Debe incluir: headline, subtítulo, botón CTA, elemento visual. Se recomienda usar clases de Tailwind."
  },
  en: {
    "title": "Landing Page Hero",
    "scenario": "Design the first visible section of the mobile landing page for Breeze, a meditation and wellness app. Capture attention within three seconds and encourage downloads.",
    "objective": "Create a calm, clear mobile hero with a strong headline, brief subtitle, download button and a placeholder illustration or composition of shapes.",
    "constraints": "Mobile only. Include a headline, subtitle, action button and visual element. No JavaScript. Tailwind classes are encouraged.",
    "starter": "Add your landing page hero here."
  },
}

const appLanding = {
  es: {
    "title": "Landing Page para App Móvil",
    "scenario": "Estás diseñando la landing page de \"Zenith\", una app de meditación y bienestar. La marca es serena, moderna y accesible. El objetivo es convencer al visitante de descargar la app en menos de 30 segundos.",
    "objective": "Crea una landing page completa con: hero section (headline + CTA de descarga), 3 features con iconos, sección de testimonios (2-3) y footer con links. Debe transmitir calma y confianza.",
    "constraints": "Ambos viewports. Sin JavaScript. Debe incluir: hero, features, testimonios, footer. Diseño responsive. Se recomienda usar clases de Tailwind."
  },
  en: {
    "title": "Mobile App Landing Page",
    "scenario": "Design the landing page for Zenith, a meditation and wellness app with a serene, modern, accessible brand. Persuade visitors to download it in under 30 seconds.",
    "objective": "Build a calming, trustworthy page with a hero headline and download button, three features with icons, two or three testimonials and a footer with links.",
    "constraints": "Both viewports. Use a responsive layout with a hero, features, testimonials and footer. No JavaScript. Tailwind classes are encouraged.",
    "starter": ""
  },
}

const testimonials = {
  es: {
    "title": "Sección de Testimonios",
    "scenario": "Estás diseñando la sección de testimonios de la landing page de \"Claro\", una herramienta de gestión de proyectos para equipos remotos. El equipo de marketing necesita mostrar 3 opiniones reales de clientes para generar confianza.",
    "objective": "Crea una sección de testimonios con 3 cards que incluyan: cita del cliente, nombre, cargo/empresa y avatar (placeholder). Debe transmitir credibilidad y profesionalismo.",
    "constraints": "Solo viewport desktop. Sin JavaScript. Debe incluir: 3 testimonios con cita, nombre, cargo y avatar. Se recomienda usar clases de Tailwind."
  },
  en: {
    "title": "Testimonials Section",
    "scenario": "Design the testimonials section for Claro, a project management tool for remote teams. Marketing wants three genuine customer reviews to build trust.",
    "objective": "Create three credible, professional cards with a customer quote, name, role and company, and a placeholder avatar.",
    "constraints": "Desktop only. Include three testimonials with quotes, names, roles and avatars. No JavaScript. Tailwind classes are encouraged.",
    "starter": "Add your testimonials here. Heading — What our customers say."
  },
}

const fitnessStats = {
  es: {
    "title": "Card de Estadísticas de Fitness",
    "scenario": "Estás diseñando una card de resumen diario para \"PulseTrack\", una app de fitness minimalista. El usuario acaba de terminar su actividad del día y quiere ver sus métricas de un vistazo: pasos, calorías y minutos activos.",
    "objective": "Crea una card de estadísticas que muestre 3 métricas (pasos: 8,432, calorías: 347, minutos activos: 42) con indicadores visuales de progreso. Debe sentirse motivadora y fácil de leer.",
    "constraints": "Solo viewport móvil. Sin JavaScript. Debe incluir: 3 métricas con valores, algún indicador visual de progreso (barras, círculos, porcentajes), nombre de la app o contexto. Se recomienda usar clases de Tailwind."
  },
  en: {
    "title": "Fitness Stats Card",
    "scenario": "Design a daily summary for PulseTrack, a minimalist fitness app. Users have finished exercising and want to see steps, calories and active minutes at a glance.",
    "objective": "Build a motivating, readable card with visual progress indicators for 8,432 steps, 347 calories and 42 active minutes.",
    "constraints": "Mobile only. Include all three values, progress bars, rings or percentages, and the app name or context. No JavaScript. Tailwind classes are encouraged.",
    "starter": "Add your stats card here."
  },
}

const searchFilters = {
  es: {
    "title": "Pantalla de Búsqueda con Filtros",
    "scenario": "Estás diseñando la pantalla de búsqueda de \"Nomad\", una app de alquiler de apartamentos para nómadas digitales. El usuario busca alojamiento en una ciudad nueva y necesita filtrar por precio, tipo de espacio y duración mínima.",
    "objective": "Crea una pantalla de búsqueda con un campo de búsqueda por ciudad, 3 filtros visibles (precio, tipo, duración) y una zona donde se mostrarían los resultados (puede estar vacía o con placeholders). Debe sentirse funcional y fácil de escanear.",
    "constraints": "Solo viewport móvil. Sin JavaScript. Debe incluir: campo de búsqueda, al menos 3 filtros, zona de resultados. Se recomienda usar clases de Tailwind."
  },
  en: {
    "title": "Search Screen with Filters",
    "scenario": "Design search for Nomad, an apartment rental app for digital nomads. Users looking for housing in a new city need filters for price, space type and minimum stay.",
    "objective": "Build a scannable, practical screen with city search, three visible filters (price, type and duration) and a results area that can be empty or use placeholders.",
    "constraints": "Mobile only. Include a search field, at least three filters and a results area. No JavaScript. Tailwind classes are encouraged.",
    "starter": "Add your search screen here. Placeholder — Search city…"
  },
}

const paymentConfirm = {
  es: {
    "title": "Modal de Confirmación de Pago",
    "scenario": "Estás diseñando el modal de confirmación de pago de \"QuickPay\", una app de pagos móviles. El usuario acaba de introducir los datos de su tarjeta y está a punto de confirmar una transferencia de €45.00 a un contacto. El diseño debe transmitir seguridad y claridad.",
    "objective": "Crea un modal de confirmación de pago que muestre: monto (€45.00), destinatario, últimos 4 dígitos de la tarjeta, un botón \"Confirmar pago\" y un enlace \"Cancelar\". Debe sentirse seguro y profesional.",
    "constraints": "Solo viewport móvil. Sin JavaScript. Debe incluir: monto, destinatario, método de pago resumido, botón de confirmar, opción de cancelar. Se recomienda usar clases de Tailwind."
  },
  en: {
    "title": "Payment Confirmation Dialog",
    "scenario": "Design a clear, secure confirmation for QuickPay, a mobile payments app. The user just entered card details and is about to send €45.00 to a contact.",
    "objective": "Create a professional, reassuring dialog with the amount (€45.00), recipient, last four card digits, a Confirm payment button and a Cancel link.",
    "constraints": "Mobile only. Include amount, recipient, payment method summary, confirmation button and cancellation option. No JavaScript. Tailwind classes are encouraged.",
    "starter": "Add your confirmation dialog here."
  },
}

const analyticsDashboard = {
  es: {
    "title": "Dashboard de Analytics",
    "scenario": "Estás diseñando el dashboard principal de \"Metrix\", una herramienta de analytics para startups. El CEO necesita ver de un vistazo las métricas clave del negocio: usuarios activos, ingresos, conversión y tendencias.",
    "objective": "Crea un dashboard con 4 tarjetas de métricas principales (con número y tendencia), un área para gráfico placeholder y una tabla de top 5 páginas. Debe sentirse profesional y data-driven.",
    "constraints": "Viewport desktop. Sin JavaScript. Debe incluir: 4 KPI cards, área de gráfico, tabla de datos. Layout limpio y escaneable. Se recomienda usar clases de Tailwind."
  },
  en: {
    "title": "Analytics Dashboard",
    "scenario": "Design the main dashboard for Metrix, an analytics tool for startups. The CEO needs a quick view of active users, revenue, conversion and trends.",
    "objective": "Build a professional dashboard with four key metric cards showing values and trends, a chart placeholder and a table of the top five pages.",
    "constraints": "Desktop. Include four KPI cards, a chart area and a data table in a clean, scannable layout. No JavaScript. Tailwind classes are encouraged.",
    "starter": ""
  },
}

export const catalog: readonly Revision[] = [
  { source: { ...travelNav.es, slug: "travel-nav-d30", viewport: "mobile",
      template_html: null, template_css: null }, en: travelNav.en },
  { source: { ...travelNav.es, slug: "travel-nav-d23", viewport: "mobile",
      template_html: null, template_css: null }, en: travelNav.en },
  { source: { ...travelNav.es, slug: "travel-nav-d9", viewport: "mobile",
      template_html: "<div class=\"min-h-screen p-6\">\n  <!-- Tu navegación aquí -->\n  <h1 class=\"text-xl font-bold\">Nomad Travel</h1>\n</div>", template_css: "/* Añade tus estilos aquí */" }, en: travelNav.en },
  { source: { ...travelNav.es, slug: "travel-nav-d2", viewport: "mobile",
      template_html: "<div class=\"min-h-screen p-6\">\n  <!-- Tu navegación aquí -->\n  <h1 class=\"text-xl font-bold\">Nomad Travel</h1>\n</div>", template_css: "/* Añade tus estilos aquí */" }, en: travelNav.en },
  { source: { ...musicLogin.es, slug: "music-login-d29", viewport: "mobile",
      template_html: "<div class=\"min-h-screen flex flex-col items-center justify-center p-6\"><h1 class=\"text-2xl font-bold mb-8\">Wavvy</h1><!-- Tu formulario de login aquí --></div>", template_css: "/* Añade tus estilos aquí */" }, en: musicLogin.en },
  { source: { ...musicLogin.es, slug: "music-login-d22", viewport: "mobile",
      template_html: "<div class=\"min-h-screen flex flex-col items-center justify-center p-6\"><h1 class=\"text-2xl font-bold mb-8\">Wavvy</h1><!-- Tu formulario de login aquí --></div>", template_css: "/* Añade tus estilos aquí */" }, en: musicLogin.en },
  { source: { ...musicLogin.es, slug: "music-login-d8", viewport: "mobile",
      template_html: "<div class=\"min-h-screen flex flex-col items-center justify-center p-6\"><h1 class=\"text-2xl font-bold mb-8\">Wavvy</h1><!-- Tu formulario de login aquí --></div>", template_css: "/* Añade tus estilos aquí */" }, en: musicLogin.en },
  { source: { ...musicLogin.es, slug: "music-login-d1", viewport: "mobile",
      template_html: "<div class=\"min-h-screen flex flex-col items-center justify-center p-6\"><h1 class=\"text-2xl font-bold mb-8\">Wavvy</h1><!-- Tu formulario de login aquí --></div>", template_css: "/* Añade tus estilos aquí */" }, en: musicLogin.en },
  { source: { ...onboardingScreen.es, slug: "onboarding-screen-d28", viewport: "mobile",
      template_html: null, template_css: null }, en: onboardingScreen.en },
  { source: { ...onboardingScreen.es, slug: "onboarding-screen-d21", viewport: "mobile",
      template_html: null, template_css: null }, en: onboardingScreen.en },
  { source: { ...onboardingScreen.es, slug: "onboarding-screen-d7", viewport: "mobile",
      template_html: "<div class=\"min-h-screen flex flex-col items-center justify-center p-6\">\n  <!-- Tu pantalla de onboarding aquí -->\n  <h1 class=\"text-2xl font-bold\">Bienvenido</h1>\n</div>", template_css: "/* Añade tus estilos aquí */" }, en: onboardingScreen.en },
  { source: { ...taskList.es, slug: "task-list-d27", viewport: "mobile",
      template_html: null, template_css: null }, en: taskList.en },
  { source: { ...taskList.es, slug: "task-list-d20", viewport: "mobile",
      template_html: null, template_css: null }, en: taskList.en },
  { source: { ...taskList.es, slug: "task-list-d6", viewport: "mobile",
      template_html: "<div class=\"min-h-screen p-6\">\n  <!-- Tu lista de tareas aquí -->\n  <h2 class=\"text-lg font-bold\">Mis tareas</h2>\n</div>", template_css: "/* Añade tus estilos aquí */" }, en: taskList.en },
  { source: { ...userProfile.es, slug: "user-profile-d26", viewport: "mobile",
      template_html: null, template_css: null }, en: userProfile.en },
  { source: { ...userProfile.es, slug: "user-profile-d5", viewport: "mobile",
      template_html: "<div class=\"min-h-screen flex flex-col items-center justify-center p-6\">\n  <!-- Tu perfil de usuario aquí -->\n  <div class=\"w-full max-w-sm\">\n    <h2 class=\"text-lg font-bold text-center\">Perfil</h2>\n  </div>\n</div>", template_css: "/* Añade tus estilos aquí */" }, en: userProfile.en },
  { source: { ...notificationBanner.es, slug: "notification-banner-d25", viewport: "desktop",
      template_html: null, template_css: null }, en: notificationBanner.en },
  { source: { ...notificationBanner.es, slug: "notification-banner-d4", viewport: "desktop",
      template_html: "<div class=\"min-h-screen p-8\">\n  <!-- Tu banner de notificación aquí -->\n  <div class=\"w-full rounded-lg p-4\">\n    <p class=\"font-medium\">50% de descuento</p>\n  </div>\n</div>", template_css: "/* Añade tus estilos aquí */" }, en: notificationBanner.en },
  { source: { ...productCard.es, slug: "product-card-d24", viewport: "mobile",
      template_html: null, template_css: null }, en: productCard.en },
  { source: { ...productCard.es, slug: "product-card-d10", viewport: "mobile",
      template_html: "<div class=\"min-h-screen flex items-center justify-center p-6\">\n  <!-- Tu tarjeta de producto aquí -->\n  <div class=\"w-full max-w-sm rounded-lg p-4\">\n    <h3 class=\"text-lg font-bold\">Producto</h3>\n  </div>\n</div>", template_css: "/* Añade tus estilos aquí */" }, en: productCard.en },
  { source: { ...productCard.es, slug: "product-card-d3", viewport: "mobile",
      template_html: "<div class=\"min-h-screen flex items-center justify-center p-6\">\n  <!-- Tu tarjeta de producto aquí -->\n  <div class=\"w-full max-w-sm rounded-lg p-4\">\n    <h3 class=\"text-lg font-bold\">Producto</h3>\n  </div>\n</div>", template_css: "/* Añade tus estilos aquí */" }, en: productCard.en },
  { source: { ...saasPricing.es, slug: "saas-pricing-w4", viewport: "desktop",
      template_html: null, template_css: null }, en: saasPricing.en },
  { source: { ...saasPricing.es, slug: "saas-pricing-w1", viewport: "desktop",
      template_html: null, template_css: null }, en: saasPricing.en },
  { source: { ...creative404.es, slug: "creative-404-d19", viewport: "mobile",
      template_html: "<div class=\"min-h-screen flex flex-col items-center justify-center p-6\">\n  <!-- Tu diseño creativo aquí -->\n  <h1 class=\"text-6xl font-bold\">404</h1>\n</div>", template_css: "/* Añade tus estilos aquí */" }, en: creative404.en },
  { source: { ...settingsPanel.es, slug: "settings-panel-d18", viewport: "desktop",
      template_html: "<div class=\"min-h-screen flex p-8\">\n  <!-- Tu panel de configuración aquí -->\n  <nav class=\"w-48\">\n    <h2 class=\"text-lg font-bold\">Configuración</h2>\n  </nav>\n  <main class=\"flex-1 pl-8\"></main>\n</div>", template_css: "/* Añade tus estilos aquí */" }, en: settingsPanel.en },
  { source: { ...recipeCard.es, slug: "recipe-card-d17", viewport: "mobile",
      template_html: "<div class=\"min-h-screen flex items-center justify-center p-6\">\n  <!-- Tu card de receta aquí -->\n  <div class=\"w-full max-w-sm rounded-lg overflow-hidden\">\n    <h3 class=\"text-lg font-bold p-4\">Pasta al pesto casero</h3>\n  </div>\n</div>", template_css: "/* Añade tus estilos aquí */" }, en: recipeCard.en },
  { source: { ...contactForm.es, slug: "contact-form-d16", viewport: "desktop",
      template_html: "<div class=\"min-h-screen flex items-center justify-center p-8\">\n  <!-- Tu formulario de contacto aquí -->\n  <div class=\"max-w-2xl w-full\">\n    <h2 class=\"text-2xl font-bold\">Sol Studio</h2>\n  </div>\n</div>", template_css: "/* Añade tus estilos aquí */" }, en: contactForm.en },
  { source: { ...landingHero.es, slug: "landing-hero-d15", viewport: "mobile",
      template_html: "<div class=\"min-h-screen flex flex-col items-center justify-center p-6\">\n  <!-- Tu hero de landing aquí -->\n  <h1 class=\"text-3xl font-bold\">Breeze</h1>\n</div>", template_css: "/* Añade tus estilos aquí */" }, en: landingHero.en },
  { source: { ...appLanding.es, slug: "app-landing-w3", viewport: "both",
      template_html: null, template_css: null }, en: appLanding.en },
  { source: { ...testimonials.es, slug: "testimonials-d14", viewport: "desktop",
      template_html: "<div class=\"min-h-screen flex items-center justify-center p-8\">\n  <!-- Tu sección de testimonios aquí -->\n  <div class=\"max-w-4xl w-full\">\n    <h2 class=\"text-2xl font-bold text-center\">Lo que dicen nuestros clientes</h2>\n  </div>\n</div>", template_css: "/* Añade tus estilos aquí */" }, en: testimonials.en },
  { source: { ...fitnessStats.es, slug: "fitness-stats-d13", viewport: "mobile",
      template_html: "<div class=\"min-h-screen flex items-center justify-center p-6\">\n  <!-- Tu card de estadísticas aquí -->\n  <div class=\"w-full max-w-sm rounded-lg p-6\">\n    <h2 class=\"text-lg font-bold\">PulseTrack</h2>\n  </div>\n</div>", template_css: "/* Añade tus estilos aquí */" }, en: fitnessStats.en },
  { source: { ...searchFilters.es, slug: "search-filters-d12", viewport: "mobile",
      template_html: "<div class=\"min-h-screen p-6\">\n  <!-- Tu pantalla de búsqueda aquí -->\n  <input type=\"text\" placeholder=\"Buscar ciudad...\" class=\"w-full p-2 rounded\" />\n</div>", template_css: "/* Añade tus estilos aquí */" }, en: searchFilters.en },
  { source: { ...paymentConfirm.es, slug: "payment-confirm-d11", viewport: "mobile",
      template_html: "<div class=\"min-h-screen flex items-center justify-center p-6\">\n  <!-- Tu modal de confirmación aquí -->\n  <div class=\"w-full max-w-sm rounded-lg p-6\">\n    <p class=\"text-lg font-bold\">€45.00</p>\n  </div>\n</div>", template_css: "/* Añade tus estilos aquí */" }, en: paymentConfirm.en },
  { source: { ...analyticsDashboard.es, slug: "analytics-dashboard-w2", viewport: "desktop",
      template_html: null, template_css: null }, en: analyticsDashboard.en },
]

export function localizeChallenge(source: Source, locale: Locale) {
  const slug = source.source_slug ?? source.slug
  const match = catalog.find(({ source: row }) =>
    slug === row.slug && source.title === row.title &&
    source.scenario === row.scenario && source.objective === row.objective &&
    (source.constraints ?? "") === (row.constraints ?? "") &&
    source.viewport === row.viewport &&
    ((source.template_html ?? "") === (row.template_html ?? "") ||
      // Only accept the exact saved form of the reviewed template in a room.
      (source.source_slug && source.template_html === row.template_html?.replace(/<!--.*?-->/g, "").replace(" />", ">"))) &&
    (source.template_css ?? "") === (row.template_css ?? "")
  )
  const copy = match && locale === "en" ? match.en : source
  return {
    title: copy.title, scenario: copy.scenario, objective: copy.objective,
    constraints: copy.constraints, original: !match,
    starter: !match || !source.template_html ? null : locale === "en"
      ? match.en.starter + (source.template_css ? " Add your styles here." : "")
      : match.source.template_html?.match(/<!-- (.*?) -->/)?.[1] ?? null,
  }
}
