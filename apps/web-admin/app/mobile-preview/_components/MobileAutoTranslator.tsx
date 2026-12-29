"use client";

import React, { useEffect, useRef } from "react";
import { useMobileI18n, type SupportedLanguageCode } from "../_lib/i18n";

type LangMap = { fr: string; es: string; pt: string; ar: string };

/**
 * Comprehensive A–Z UI phrase catalog across all 28 Openclub Golf mobile screens
 * (Splash, Onboarding, Auth, Hub, Tournaments, Filter, Details, Checkout, Play Golf,
 * Scoring, Attestation, Leaderboard, My Rounds, Handicap, Pro Coaching, Friends,
 * Chat, Notifications, Profile Hub & all 9 Profile Sub-Pages).
 *
 * Lookup is case-insensitive on trimmed text so Sentence Case, Title Case, and UPPERCASE
 * variants all translate cleanly while preserving dynamic user data (names, clubs, scores).
 */
const RAW_PHRASES: Record<string, LangMap> = {
  // ── Splash & Onboarding ──
  "your club. your game. live.": {
    fr: "Votre club. Votre jeu. En direct.",
    es: "Tu club. Tu juego. En vivo.",
    pt: "Seu clube. Seu jogo. Ao vivo.",
    ar: "ناديك. لعبتك. مباشرة.",
  },
  "skip": { fr: "Passer", es: "Omitir", pt: "Pular", ar: "تخطي" },
  "next": { fr: "Suivant", es: "Siguiente", pt: "Próximo", ar: "التالي" },
  "get started": { fr: "Commencer", es: "Comenzar", pt: "Começar", ar: "ابدأ الآن" },
  "official tournaments": {
    fr: "TOURNOIS OFFICIELS",
    es: "TORNEOS OFICIALES",
    pt: "TORNEIOS OFICIAIS",
    ar: "البطولات الرسمية",
  },
  "compete in club & open tournaments": {
    fr: "Participez aux tournois de club et ouverts",
    es: "Compite en torneos de club y abiertos",
    pt: "Dispute torneios de clube e abertos",
    ar: "نافس في بطولات الأندية والبطولات المفتوحة",
  },
  "register in seconds, view your tee time and flight pairings, and follow live leaderboards hole by hole.": {
    fr: "Inscrivez-vous en quelques secondes, consultez votre heure de départ et suivez le classement en direct trou par trou.",
    es: "Regístrate en segundos, consulta tu hora de salida y sigue la clasificación en vivo hoyo por hoyo.",
    pt: "Inscreva-se em segundos, veja seu horário de saída e acompanhe a classificação ao vivo buraco por buraco.",
    ar: "سجّل في ثوانٍ، اعرف وقت انطلاقك ومجموعتك، وتابع لوحة النتائج المباشرة حفرة بحفرة.",
  },
  "live scoring & play golf": {
    fr: "SCORE EN DIRECT & JOUER",
    es: "MARCADOR EN VIVO Y JUGAR",
    pt: "PLACAR AO VIVO E JOGAR",
    ar: "التسجيل المباشر واللعب",
  },
  "score every round & track your handicap": {
    fr: "Enregistrez chaque partie et suivez votre handicap",
    es: "Anota cada ronda y sigue tu hándicap",
    pt: "Registre cada rodada e acompanhe seu handicap",
    ar: "سجّل كل جولة وتابع مؤشر الهانديكاب",
  },
  "play solo rounds, host group games with friends, attest group scorecards, and watch your whs index update automatically.": {
    fr: "Jouez en solo, organisez des parties de groupe entre amis, validez vos cartes et suivez votre index WHS automatiquement.",
    es: "Juega rondas en solitario, organiza partidas de grupo con amigos, certifica tarjetas y ve tu índice WHS actualizarse automáticamente.",
    pt: "Jogue sozinho, organize jogos em grupo com amigos, valide cartões e acompanhe seu índice WHS automaticamente.",
    ar: "العب جولات فردية، نظّم مباريات جماعية مع أصدقائك، وثّق بطاقات النتائج، وشاهد تحديث مؤشر WHS تلقائياً.",
  },
  "coaching & friends": {
    fr: "COACHING & AMIS",
    es: "COACHING Y AMIGOS",
    pt: "COACHING E AMIGOS",
    ar: "التدريب والأصدقاء",
  },
  "book verified pros & play with friends": {
    fr: "Réservez des pros vérifiés et jouez entre amis",
    es: "Reserva pros verificados y juega con amigos",
    pt: "Agende com pros verificados e jogue com amigos",
    ar: "احجز مع مدربين معتمدين والعب مع أصدقائك",
  },
  "book lessons with verified club professionals, get notified when friends tee off, and share your best rounds.": {
    fr: "Réservez des cours avec des pros vérifiés, recevez une alerte quand vos amis jouent et partagez vos meilleures parties.",
    es: "Reserva clases con profesionales verificados, recibe alertas cuando tus amigos salgan al campo y comparte tus mejores rondas.",
    pt: "Agende aulas com profissionais verificados, receba alertas quando amigos jogarem e compartilhe suas melhores rodadas.",
    ar: "احجز دروساً مع محترفي الأندية المعتمدين، وتلقَّ إشعاراً عند انطلاق أصدقائك، وشارك أفضل جولاتك.",
  },
  "live leaderboard": { fr: "CLASSEMENT EN DIRECT", es: "CLASIFICACIÓN EN VIVO", pt: "CLASSIFICAÇÃO AO VIVO", ar: "النتائج المباشرة" },
  "whs handicap": { fr: "HANDICAP WHS", es: "HÁNDICAP WHS", pt: "HANDICAP WHS", ar: "هانديكاب WHS" },
  "attested by marker": { fr: "Validé par le marqueur", es: "Certificado por el marcador", pt: "Validado pelo marcador", ar: "معتمد من المسجّل" },
  "full swing lesson": { fr: "Cours de swing complet", es: "Clase de swing completo", pt: "Aula de swing completo", ar: "درس الضربة الكاملة" },
  "with your club pro": { fr: "Avec votre pro de club", es: "Con tu pro del club", pt: "Com seu pro do clube", ar: "مع محترف ناديك" },
  "verified club pros": { fr: "PROS DE CLUB VÉRIFIÉS", es: "PROS DE CLUB VERIFICADOS", pt: "PROS VERIFICADOS", ar: "محترفو الأندية المعتمدون" },
  "book lessons": { fr: "Réserver un cours", es: "Reservar clases", pt: "Agendar aulas", ar: "احجز دروساً" },
  "already have an account?": { fr: "Déjà un compte ?", es: "¿Ya tienes una cuenta?", pt: "Já tem uma conta?", ar: "هل لديك حساب بالفعل؟" },

  // ── Auth (Login, Register, Verify, Forgot, Reset) ──
  "welcome back": { fr: "Bon retour", es: "Bienvenido de nuevo", pt: "Bem-vindo de volta", ar: "مرحباً بعودتك" },
  "sign in to see your tournaments and scores.": {
    fr: "Connectez-vous pour voir vos tournois et scores.",
    es: "Inicia sesión para ver tus torneos y resultados.",
    pt: "Entre para ver seus torneios e pontuações.",
    ar: "سجّل الدخول لعرض بطولاتك ونتائجك.",
  },
  "continue with google": { fr: "Continuer avec Google", es: "Continuar con Google", pt: "Continuar com Google", ar: "المتابعة باستخدام Google" },
  "or": { fr: "OU", es: "O", pt: "OU", ar: "أو" },
  "email address": { fr: "Adresse e-mail", es: "Correo electrónico", pt: "Endereço de e-mail", ar: "البريد الإلكتروني" },
  "password": { fr: "Mot de passe", es: "Contraseña", pt: "Senha", ar: "كلمة المرور" },
  "confirm password": { fr: "Confirmer le mot de passe", es: "Confirmar contraseña", pt: "Confirmar senha", ar: "تأكيد كلمة المرور" },
  "passwords do not match.": { fr: "Les mots de passe ne correspondent pas.", es: "Las contraseñas no coinciden.", pt: "As senhas não coincidem.", ar: "كلمتا المرور غير متطابقتين." },
  "remember me": { fr: "Se souvenir de moi", es: "Recordarme", pt: "Lembrar de mim", ar: "تذكرني" },
  "forgot password?": { fr: "Mot de passe oublié ?", es: "¿Olvidaste tu contraseña?", pt: "Esqueceu a senha?", ar: "نسيت كلمة المرور؟" },
  "sign in": { fr: "Se connecter", es: "Iniciar sesión", pt: "Entrar", ar: "تسجيل الدخول" },
  "create account": { fr: "Créer un compte", es: "Crear cuenta", pt: "Criar conta", ar: "إنشاء حساب" },
  "create your account": { fr: "Créez votre compte", es: "Crea tu cuenta", pt: "Crie sua conta", ar: "أنشئ حسابك" },
  "your golf profile": { fr: "Votre profil de golf", es: "Tu perfil de golf", pt: "Seu perfil de golfe", ar: "ملفك في الغولف" },
  "contact and alerts": { fr: "Contact et alertes", es: "Contacto y alertas", pt: "Contato e alertas", ar: "التواصل والتنبيهات" },
  "verify your email": { fr: "Vérifiez votre e-mail", es: "Verifica tu correo", pt: "Verifique seu e-mail", ar: "تحقق من بريدك الإلكتروني" },
  "set new password": { fr: "Nouveau mot de passe", es: "Nueva contraseña", pt: "Nova senha", ar: "تعيين كلمة مرور جديدة" },
  "first name": { fr: "Prénom", es: "Nombre", pt: "Nome", ar: "الاسم الأول" },
  "last name": { fr: "Nom", es: "Apellido", pt: "Sobrenome", ar: "اسم العائلة" },
  "continue": { fr: "Continuer", es: "Continuar", pt: "Continuar", ar: "متابعة" },
  "how would you describe your game?": { fr: "Comment décririez-vous votre jeu ?", es: "¿Cómo describirías tu juego?", pt: "Como você descreve seu jogo?", ar: "كيف تصف مستواك في اللعب؟" },
  "beginner": { fr: "Débutant", es: "Principiante", pt: "Iniciante", ar: "مبتدئ" },
  "club golfer": { fr: "Golfeur de club", es: "Golfista de club", pt: "Golfista de clube", ar: "لاعب نادي" },
  "professional": { fr: "Professionnel", es: "Profesional", pt: "Profissional", ar: "محترف" },
  "official handicap index": { fr: "Index de handicap officiel", es: "Índice de hándicap oficial", pt: "Índice de handicap oficial", ar: "مؤشر الهانديكاب الرسمي" },
  "home golf club": { fr: "Club de golf principal", es: "Club de golf local", pt: "Clube de golfe", ar: "نادي الغولف الرئيسي" },
  "gender": { fr: "Genre", es: "Género", pt: "Gênero", ar: "الجنس" },
  "male": { fr: "Homme", es: "Masculino", pt: "Masculino", ar: "ذكر" },
  "female": { fr: "Femme", es: "Femenino", pt: "Feminino", ar: "أنثى" },
  "date of birth": { fr: "Date de naissance", es: "Fecha de nacimiento", pt: "Data de nascimento", ar: "تاريخ الميلاد" },
  "add a photo (optional)": { fr: "Ajouter une photo (optionnel)", es: "Añadir foto (opcional)", pt: "Adicionar foto (opcional)", ar: "إضافة صورة (اختياري)" },
  "upload": { fr: "Importer", es: "Subir", pt: "Enviar", ar: "رفع" },
  "change": { fr: "Changer", es: "Cambiar", pt: "Alterar", ar: "تغيير" },
  "mobile phone number": { fr: "Numéro de téléphone", es: "Número de teléfono", pt: "Número de telefone", ar: "رقم الهاتف المحمول" },
  "state": { fr: "État / Région", es: "Estado / Región", pt: "Estado", ar: "الولاية / المنطقة" },
  "city / lga": { fr: "Ville", es: "Ciudad", pt: "Cidade", ar: "المدينة" },
  "tee times and pairings": { fr: "Heures de départ et groupes", es: "Horarios de salida y grupos", pt: "Horários de saída e grupos", ar: "أوقات الانطلاق والمجموعات" },
  "live scores": { fr: "Scores en direct", es: "Resultados en vivo", pt: "Placares ao vivo", ar: "النتائج المباشرة" },
  "already a member?": { fr: "Déjà membre ?", es: "¿Ya eres miembro?", pt: "Já é membro?", ar: "هل أنت عضو بالفعل؟" },
  "change email": { fr: "Changer d'e-mail", es: "Cambiar correo", pt: "Alterar e-mail", ar: "تغيير البريد الإلكتروني" },
  "send reset link": { fr: "Envoyer le lien", es: "Enviar enlace", pt: "Enviar link", ar: "إرسال رابط إعادة التعيين" },
  "update password": { fr: "Mettre à jour le mot de passe", es: "Actualizar contraseña", pt: "Atualizar senha", ar: "تحديث كلمة المرور" },

  // ── Home Hub & Navigation ──
  "home": { fr: "Accueil", es: "Inicio", pt: "Início", ar: "الرئيسية" },
  "discover": { fr: "Découvrir", es: "Explorar", pt: "Explorar", ar: "استكشف" },
  "play golf": { fr: "Jouer", es: "Jugar", pt: "Jogar", ar: "العب" },
  "booking": { fr: "Réserver", es: "Reservas", pt: "Reservas", ar: "الحجوزات" },
  "profile": { fr: "Profil", es: "Perfil", pt: "Perfil", ar: "الملف" },
  "friends on the course": { fr: "Amis sur le parcours", es: "Amigos en el campo", pt: "Amigos no campo", ar: "أصدقاء في الملعب" },
  "upcoming tournaments": { fr: "Tournois à venir", es: "Próximos torneos", pt: "Próximos torneios", ar: "البطولات القادمة" },
  "featured tournaments": { fr: "Tournois à la une", es: "Torneos destacados", pt: "Torneios em destaque", ar: "بطولات مميزة" },
  "live tournament": { fr: "Tournoi en direct", es: "Torneo en vivo", pt: "Torneio ao vivo", ar: "بطولة مباشرة" },
  "quick actions": { fr: "Actions rapides", es: "Acciones rápidas", pt: "Ações rápidas", ar: "إجراءات سريعة" },
  "view all": { fr: "Voir tout", es: "Ver todo", pt: "Ver tudo", ar: "عرض الكل" },
  "see all": { fr: "Tout voir", es: "Ver todo", pt: "Ver tudo", ar: "عرض الكل" },
  "notifications": { fr: "Notifications", es: "Notificaciones", pt: "Notificações", ar: "الإشعارات" },
  "leaderboard": { fr: "Classement", es: "Clasificación", pt: "Classificação", ar: "لوحة النتائج" },

  // ── Tournaments, Details, Filter & Checkout ──
  "tournaments": { fr: "Tournois", es: "Torneos", pt: "Torneios", ar: "البطولات" },
  "upcoming": { fr: "À venir", es: "Próximos", pt: "Próximos", ar: "القادمة" },
  "ongoing": { fr: "En cours", es: "En curso", pt: "Ao vivo", ar: "الجارية" },
  "completed": { fr: "Terminés", es: "Finalizados", pt: "Concluídos", ar: "المنتهية" },
  "all": { fr: "Tous", es: "Todos", pt: "Todos", ar: "الكل" },
  "all fees": { fr: "Tous les tarifs", es: "Todas las tarifas", pt: "Todas as taxas", ar: "جميع الرسوم" },
  "free": { fr: "Gratuit", es: "Gratis", pt: "Grátis", ar: "مجاني" },
  "view details": { fr: "Voir les détails", es: "Ver detalles", pt: "Ver detalhes", ar: "عرض التفاصيل" },
  "register now": { fr: "S'inscrire", es: "Inscribirse", pt: "Inscrever-se", ar: "سجّل الآن" },
  "join tournament": { fr: "Rejoindre le tournoi", es: "Unirse al torneo", pt: "Entrar no torneio", ar: "انضم للبطولة" },
  "registered": { fr: "Inscrit", es: "Inscrito", pt: "Inscrito", ar: "مسجّل" },
  "joinable": { fr: "OUVERT", es: "DISPONIBLE", pt: "ABERTO", ar: "متاح" },
  "waitlisted": { fr: "LISTE D'ATTENTE", es: "LISTA DE ESPERA", pt: "LISTA DE ESPERA", ar: "قائمة الانتظار" },
  "entry fee": { fr: "Frais d'inscription", es: "Cuota de inscripción", pt: "Taxa de inscrição", ar: "رسوم الاشتراك" },
  "fee breakdown": { fr: "Détail des frais", es: "Desglose de tarifas", pt: "Detalhamento de taxas", ar: "تفاصيل الرسوم" },
  "tournament entry fee": { fr: "Frais du tournoi", es: "Cuota del torneo", pt: "Taxa do torneio", ar: "رسوم البطولة" },
  "service charge": { fr: "Frais de service", es: "Cargo por servicio", pt: "Taxa de serviço", ar: "رسوم الخدمة" },
  "total payable": { fr: "Total à payer", es: "Total a pagar", pt: "Total a pagar", ar: "الإجمالي المستحق" },
  "overview": { fr: "Aperçu", es: "Resumen", pt: "Visão geral", ar: "نظرة عامة" },
  "field": { fr: "Joueurs", es: "Jugadores", pt: "Jogadores", ar: "المشاركون" },
  "flights": { fr: "Groupes", es: "Grupos", pt: "Grupos", ar: "المجموعات" },
  "results": { fr: "Résultats", es: "Resultados", pt: "Resultados", ar: "النتائج" },
  "filters": { fr: "Filtres", es: "Filtros", pt: "Filtros", ar: "الفلاتر" },
  "apply filters": { fr: "Appliquer les filtres", es: "Aplicar filtros", pt: "Aplicar filtros", ar: "تطبيق الفلاتر" },
  "reset": { fr: "Réinitialiser", es: "Restablecer", pt: "Redefinir", ar: "إعادة تعيين" },

  // ── Play Golf, Scoring, Rounds & Handicap ──
  "normal round": { fr: "Partie normale", es: "Ronda normal", pt: "Rodada normal", ar: "جولة عادية" },
  "group game": { fr: "Partie de groupe", es: "Partida de grupo", pt: "Jogo em grupo", ar: "مباراة جماعية" },
  "group games": { fr: "Parties de groupe", es: "Partidas de grupo", pt: "Jogos em grupo", ar: "مباريات جماعية" },
  "start round": { fr: "Démarrer la partie", es: "Iniciar ronda", pt: "Iniciar rodada", ar: "ابدأ الجولة" },
  "start a group game": { fr: "Lancer une partie de groupe", es: "Iniciar una partida de grupo", pt: "Iniciar um jogo em grupo", ar: "ابدأ مباراة جماعية" },
  "join group game": { fr: "Rejoindre la partie de groupe", es: "Unirse a la partida de grupo", pt: "Entrar no jogo em grupo", ar: "انضم إلى المباراة الجماعية" },
  "create group game": { fr: "Créer une partie de groupe", es: "Crear partida de grupo", pt: "Criar jogo em grupo", ar: "إنشاء مباراة جماعية" },
  "group game name": { fr: "Nom de la partie de groupe", es: "Nombre de la partida de grupo", pt: "Nome do jogo em grupo", ar: "اسم المباراة الجماعية" },
  "group game venue": { fr: "Lieu de la partie de groupe", es: "Sede de la partida de grupo", pt: "Local do jogo em grupo", ar: "مكان المباراة الجماعية" },
  "group game results": { fr: "Résultats de la partie de groupe", es: "Resultados de la partida de grupo", pt: "Resultados do jogo em grupo", ar: "نتائج المباراة الجماعية" },
  "group game winner": { fr: "Vainqueur de la partie de groupe", es: "Ganador de la partida de grupo", pt: "Vencedor do jogo em grupo", ar: "الفائز بالمباراة الجماعية" },
  "group game invite": { fr: "Invitation à une partie de groupe", es: "Invitación a partida de grupo", pt: "Convite para jogo em grupo", ar: "دعوة لمباراة جماعية" },
  "group game lobby updates": { fr: "Mises à jour du salon de partie", es: "Actualizaciones de la sala de partida", pt: "Atualizações do lobby do jogo", ar: "تحديثات ردهة المباراة الجماعية" },
  "untitled group game": { fr: "Partie de groupe sans titre", es: "Partida de grupo sin título", pt: "Jogo em grupo sem título", ar: "مباراة جماعية بدون عنوان" },
  "upcoming group game": { fr: "Partie de groupe à venir", es: "Próxima partida de grupo", pt: "Próximo jogo em grupo", ar: "مباراة جماعية قادمة" },
  "upcoming group games": { fr: "Parties de groupe à venir", es: "Próximas partidas de grupo", pt: "Próximos jogos em grupo", ar: "مباريات جماعية قادمة" },
  "resume active group game": { fr: "Reprendre la partie de groupe active", es: "Reanudar partida de grupo activa", pt: "Retomar jogo em grupo ativo", ar: "استئناف المباراة الجماعية النشطة" },
  "cancel group game?": { fr: "Annuler la partie de groupe ?", es: "¿Cancelar partida de grupo?", pt: "Cancelar jogo em grupo?", ar: "إلغاء المباراة الجماعية؟" },
  "leave group game?": { fr: "Quitter la partie de groupe ?", es: "¿Salir de la partida de grupo?", pt: "Sair do jogo em grupo?", ar: "مغادرة المباراة الجماعية؟" },
  "start group game": { fr: "Lancer la partie de groupe", es: "Iniciar partida de grupo", pt: "Iniciar jogo em grupo", ar: "بدء المباراة الجماعية" },
  "group games (": { fr: "Parties de groupe (", es: "Partidas de grupo (", pt: "Jogos em grupo (", ar: "مباريات جماعية (" },
  "how do group game join codes work?": {
    fr: "Comment fonctionnent les codes d'accès aux parties de groupe ?",
    es: "¿Cómo funcionan los códigos para unirse a partidas de grupo?",
    pt: "Como funcionam os códigos de acesso aos jogos em grupo?",
    ar: "كيف تعمل رموز الانضمام إلى المباريات الجماعية؟",
  },
  "stroke play": { fr: "Stroke Play", es: "Stroke Play", pt: "Stroke Play", ar: "لعب الضربات" },
  "stableford": { fr: "Stableford", es: "Stableford", pt: "Stableford", ar: "ستابلفورد" },
  "18 holes": { fr: "18 trous", es: "18 hoyos", pt: "18 buracos", ar: "18 حفرة" },
  "front 9": { fr: "9 premiers", es: "Primeros 9", pt: "Primeiros 9", ar: "أول 9 حفر" },
  "back 9": { fr: "9 derniers", es: "Últimos 9", pt: "Últimos 9", ar: "آخر 9 حفر" },
  "yards": { fr: "Yards", es: "Yardas", pt: "Jardas", ar: "ياردة" },
  "metres": { fr: "Mètres", es: "Metros", pt: "Metros", ar: "متر" },
  "scorecard": { fr: "Carte de score", es: "Tarjeta", pt: "Cartão", ar: "بطاقة النتائج" },
  "handicap tracker": { fr: "Suivi du handicap", es: "Control de hándicap", pt: "Controle de handicap", ar: "تتبع الهانديكاب" },
  "my rounds": { fr: "Mes parties", es: "Mis rondas", pt: "Minhas rodadas", ar: "جولاتي" },

  // ── Pro Coaching ──
  "book a pro": { fr: "Réserver un Pro", es: "Reservar un Pro", pt: "Agendar um Pro", ar: "احجز مدرباً" },
  "my lessons": { fr: "Mes cours", es: "Mis clases", pt: "Minhas aulas", ar: "دروسي" },
  "pro coaching studio": { fr: "Studio Coaching Pro", es: "Estudio Pro Coaching", pt: "Estúdio Pro Coaching", ar: "استوديو التدريب المحترف" },
  "verified club pro": { fr: "PRO DE CLUB VÉRIFIÉ", es: "PRO DE CLUB VERIFICADO", pt: "PRO DE CLUBE VERIFICADO", ar: "مدرب نادي معتمد" },
  "book lesson": { fr: "Réserver le cours", es: "Reservar clase", pt: "Agendar aula", ar: "احجز الدرس" },
  "earnings": { fr: "Revenus", es: "Ganancias", pt: "Ganhos", ar: "الأرباح" },
  "payouts": { fr: "Paiements", es: "Pagos", pt: "Pagamentos", ar: "المدفوعات" },
  "availability": { fr: "Disponibilité", es: "Disponibilidad", pt: "Disponibilidade", ar: "الأوقات المتاحة" },
  "auto-fills or enter your account name": {
    fr: "Remplissage auto ou saisissez le nom du compte",
    es: "Se completa automáticamente o ingresa el titular",
    pt: "Preenchimento automático ou digite o titular",
    ar: "يُملأ تلقائياً أو أدخل اسم صاحب الحساب",
  },

  // ── Social & Profile Hub + All 9 Sub-Pages ──
  "golf identity": { fr: "IDENTITÉ GOLF", es: "IDENTIDAD DE GOLF", pt: "IDENTIDADE NO GOLFE", ar: "هوية الغولف" },
  "social & activity": { fr: "SOCIAL & ACTIVITÉ", es: "SOCIAL Y ACTIVIDAD", pt: "SOCIAL E ATIVIDADE", ar: "الأصدقاء والنشاط" },
  "preferences & security": { fr: "PRÉFÉRENCES & SÉCURITÉ", es: "PREFERENCIAS Y SEGURIDAD", pt: "PREFERÊNCIAS E SEGURANÇA", ar: "التفضيلات والأمان" },
  "personal details": { fr: "Informations personnelles", es: "Datos personales", pt: "Dados pessoais", ar: "البيانات الشخصية" },
  "handicap & rounds": { fr: "Handicap & Parties", es: "Hándicap y rondas", pt: "Handicap e rodadas", ar: "الهانديكاب والجولات" },
  "playing preferences": { fr: "Préférences de jeu", es: "Preferencias de juego", pt: "Preferências de jogo", ar: "تفضيلات اللعب" },
  "language & currency": { fr: "Langue & Devise", es: "Idioma y moneda", pt: "Idioma e moeda", ar: "اللغة والعملة" },
  "app language": { fr: "LANGUE DE L'APPLICATION", es: "IDIOMA DE LA APP", pt: "IDIOMA DO APP", ar: "لغة التطبيق" },
  "preferred currency": { fr: "DEVISE PRÉFÉRÉE", es: "MONEDA PREFERIDA", pt: "MOEDA PREFERIDA", ar: "العملة المفضلة" },
  "distance units": { fr: "UNITÉS DE DISTANCE", es: "UNIDADES DE DISTANCIA", pt: "UNIDADES DE DISTÂNCIA", ar: "وحدات المسافة" },
  "default holes": { fr: "TROUS PAR DÉFAUT", es: "HOYOS PREDETERMINADOS", pt: "BURACOS PADRÃO", ar: "الحفر الافتراضية" },
  "default round": { fr: "PARTIE PAR DÉFAUT", es: "RONDA PREDETERMINADA", pt: "RODADA PADRÃO", ar: "الجولة الافتراضية" },
  "preferred tee box": { fr: "DÉPART PRÉFÉRÉ", es: "TEE PREFERIDO", pt: "TEE PREFERIDO", ar: "نقطة الانطلاق المفضلة" },
  "default scoring format": { fr: "FORMAT DE SCORE PAR DÉFAUT", es: "FORMATO DE PUNTUACIÓN", pt: "FORMATO DE PONTUAÇÃO", ar: "نظام التسجيل الافتراضي" },
  "live conversion preview": { fr: "Aperçu de conversion en direct", es: "Vista previa de conversión", pt: "Prévia de conversão ao vivo", ar: "معاينة التحويل المباشر" },
  "save language & currency": { fr: "Enregistrer langue & devise", es: "Guardar idioma y moneda", pt: "Salvar idioma e moeda", ar: "حفظ اللغة والعملة" },
  "save preferences": { fr: "Enregistrer les préférences", es: "Guardar preferencias", pt: "Salvar preferências", ar: "حفظ التفضيلات" },
  "my friends & requests": { fr: "Mes amis & demandes", es: "Amigos y solicitudes", pt: "Amigos e convites", ar: "الأصدقاء والطلبات" },
  "my rounds & bookings": { fr: "Mes parties & réservations", es: "Mis rondas y reservas", pt: "Minhas rodadas e reservas", ar: "جولاتي وحجوزاتي" },
  "saved tournaments": { fr: "Tournois enregistrés", es: "Torneos guardados", pt: "Torneios salvos", ar: "البطولات المحفوظة" },
  "apply for coaching mode": { fr: "Devenir Coach Pro", es: "Solicitar modo Coach", pt: "Solicitar modo Coach", ar: "التقديم كمدرب محترف" },
  "password & security": { fr: "Mot de passe & sécurité", es: "Contraseña y seguridad", pt: "Senha e segurança", ar: "كلمة المرور والأمان" },
  "privacy & data": { fr: "Confidentialité & données", es: "Privacidad y datos", pt: "Privacidade e dados", ar: "الخصوصية والبيانات" },
  "help & support": { fr: "Aide & support", es: "Ayuda y soporte", pt: "Ajuda e suporte", ar: "المساعدة والدعم" },
  "legal & terms": { fr: "Mentions légales", es: "Legal y términos", pt: "Termos legais", ar: "الشروط القانونية" },
  "delete account": { fr: "Supprimer le compte", es: "Eliminar cuenta", pt: "Excluir conta", ar: "حذف الحساب" },
  "sign out": { fr: "Se déconnecter", es: "Cerrar sesión", pt: "Sair", ar: "تسجيل الخروج" },
  "my friends": { fr: "Mes amis", es: "Mis amigos", pt: "Meus amigos", ar: "أصدقائي" },
  "add friends": { fr: "Ajouter des amis", es: "Añadir amigos", pt: "Adicionar amigos", ar: "إضافة أصدقاء" },
  "sync contacts": { fr: "Synchroniser les contacts", es: "Sincronizar contactos", pt: "Sincronizar contatos", ar: "مزامنة جهات الاتصال" },
  "messages": { fr: "Messages", es: "Mensajes", pt: "Mensagens", ar: "الرسائل" },

  // ── Profile Hub Subtitles, Descriptions & Placeholders ──
  "search profile, handicap, security, club...": {
    fr: "Rechercher profil, handicap, sécurité, club...",
    es: "Buscar perfil, hándicap, seguridad, club...",
    pt: "Pesquisar perfil, handicap, segurança, clube...",
    ar: "ابحث في الملف، الهانديكاب، الأمان، النادي...",
  },
  "name, photo, dob, phone & location": {
    fr: "Nom, photo, date de naissance, téléphone et lieu",
    es: "Nombre, foto, fecha de nacimiento, teléfono y ubicación",
    pt: "Nome, foto, data de nascimento, telefone e local",
    ar: "الاسم، الصورة، تاريخ الميلاد، الهاتف والموقع",
  },
  "verified whs index, scoring history & trend": {
    fr: "Index WHS vérifié, historique des scores et tendance",
    es: "Índice WHS verificado, historial y tendencia",
    pt: "Índice WHS verificado, histórico e tendência",
    ar: "مؤشر WHS المعتمد، سجل النتائج والاتجاه",
  },
  "golf companions & pending invites": {
    fr: "Partenaires de golf et invitations en attente",
    es: "Compañeros de golf e invitaciones pendientes",
    pt: "Companheiros de golfe e convites pendentes",
    ar: "رفقاء الغولف والدعوات المعلقة",
  },
  "tournaments, group games & pro lessons": {
    fr: "Tournois, parties de groupe et cours pro",
    es: "Torneos, partidas de grupo y clases pro",
    pt: "Torneios, jogos em grupo e aulas pro",
    ar: "البطولات، المباريات الجماعية ودروس المحترفين",
  },
  "view your bookmarked tournaments": {
    fr: "Voir vos tournois enregistrés",
    es: "Ver tus torneos guardados",
    pt: "Ver seus torneios salvos",
    ar: "عرض البطولات المحفوظة",
  },
  "apply to become a verified club pro": {
    fr: "Postuler pour devenir Pro de club vérifié",
    es: "Solicitar ser Pro de club verificado",
    pt: "Candidatar-se para ser Pro verificado",
    ar: "قدّم لتصبح مدرب نادي معتمد",
  },
  "manage coaching services, availability & payouts": {
    fr: "Gérer vos cours, disponibilités et paiements",
    es: "Gestionar clases, disponibilidad y pagos",
    pt: "Gerenciar aulas, disponibilidade e pagamentos",
    ar: "إدارة خدمات التدريب والأوقات والمدفوعات",
  },
  "change password & active sessions": {
    fr: "Changer le mot de passe et les sessions actives",
    es: "Cambiar contraseña y sesiones activas",
    pt: "Alterar senha e sessões ativas",
    ar: "تغيير كلمة المرور والجلسات النشطة",
  },
  "scorecard visibility & friend requests": {
    fr: "Visibilité des scores et demandes d'amis",
    es: "Visibilidad de tarjetas y solicitudes de amistad",
    pt: "Visibilidade do cartão e pedidos de amizade",
    ar: "خصوصية بطاقة النتائج وطلبات الصداقة",
  },
  "faqs, report a bug & contact support": {
    fr: "FAQ, signaler un bug et contacter le support",
    es: "Preguntas frecuentes, reportar error y soporte",
    pt: "Perguntas frequentes, relatar erro e suporte",
    ar: "الأسئلة الشائعة، الإبلاغ عن مشكلة والدعم",
  },
  "terms of service & privacy policy": {
    fr: "Conditions d'utilisation et politique de confidentialité",
    es: "Términos de servicio y política de privacidad",
    pt: "Termos de serviço e política de privacidade",
    ar: "شروط الخدمة وسياسة الخصوصية",
  },
  "permanently remove your account": {
    fr: "Supprimer définitivement votre compte",
    es: "Eliminar tu cuenta permanentemente",
    pt: "Remover sua conta permanentemente",
    ar: "حذف حسابك نهائياً",
  },
  "choose the language you prefer across openclub golf. saved to your account so it restores on any device.": {
    fr: "Choisissez votre langue préférée sur Openclub Golf. Enregistrée sur votre compte pour tous vos appareils.",
    es: "Elige tu idioma preferido en Openclub Golf. Se guarda en tu cuenta para restaurarse en cualquier dispositivo.",
    pt: "Escolha seu idioma preferido no Openclub Golf. Salvo na sua conta para qualquer dispositivo.",
    ar: "اختر لغتك المفضلة في Openclub Golf. يتم حفظها في حسابك لاستعادتها على أي جهاز.",
  },
  "tournament entry fees and pro coaching prices automatically display in your selected currency using live exchange rates.": {
    fr: "Les frais de tournoi et les tarifs des cours s'affichent automatiquement dans votre devise avec les taux en direct.",
    es: "Las cuotas de torneos y precios de clases se muestran automáticamente en tu moneda con tasas en vivo.",
    pt: "As taxas de torneios e preços de aulas são exibidos automaticamente na sua moeda com taxas ao vivo.",
    ar: "تُعرض رسوم البطولات وأسعار التدريب تلقائياً بعملتك المختارة وفق أسعار الصرف المباشرة.",
  },
  "checkout always shows the exact organizer billing currency alongside your converted estimate.": {
    fr: "Le paiement affiche toujours la devise exacte de l'organisateur à côté de votre estimation convertie.",
    es: "El pago siempre muestra la moneda exacta del organizador junto a tu estimación convertida.",
    pt: "O pagamento sempre mostra a moeda exata do organizador junto à estimativa convertida.",
    ar: "يعرض الدفع دائماً عملة المنظم الدقيقة إلى جانب القيمة التقديرية المحوّلة.",
  },
  "enter your password": { fr: "Entrez votre mot de passe", es: "Ingresa tu contraseña", pt: "Digite sua senha", ar: "أدخل كلمة المرور" },
  "search your club": { fr: "Rechercher votre club", es: "Busca tu club", pt: "Procure seu clube", ar: "ابحث عن ناديك" },
  "search tournaments...": { fr: "Rechercher des tournois...", es: "Buscar torneos...", pt: "Pesquisar torneios...", ar: "ابحث عن البطولات..." },
  "re-enter your password": { fr: "Confirmez votre mot de passe", es: "Vuelve a escribir tu contraseña", pt: "Digite sua senha novamente", ar: "أعد إدخال كلمة المرور" },
  "create a password": { fr: "Créez un mot de passe", es: "Crea una contraseña", pt: "Crie uma senha", ar: "أنشئ كلمة مرور" },
  "get a reminder before you play": { fr: "Recevez un rappel avant de jouer", es: "Recibe un recordatorio antes de jugar", pt: "Receba um lembrete antes de jogar", ar: "احصل على تذكير قبل اللعب" },
  "follow friends and the leaderboard": { fr: "Suivez vos amis et le classement", es: "Sigue a tus amigos y la clasificación", pt: "Acompanhe amigos e o placar", ar: "تابع أصدقاءك ولوحة النتائج" },
  "shown on the leaderboard · auto-resized": { fr: "Affiché sur le classement · Redimensionné", es: "Visible en la clasificación · Autoajustado", pt: "Exibido no placar · Redimensionado", ar: "يظهر في لوحة النتائج · تعديل تلقائي" },
  "no tournaments found": { fr: "Aucun tournoi trouvé", es: "No se encontraron torneos", pt: "Nenhum torneio encontrado", ar: "لم يتم العثور على بطولات" },
  "no saved tournaments yet": { fr: "Aucun tournoi enregistré", es: "Aún no hay torneos guardados", pt: "Nenhum torneio salvo ainda", ar: "لا توجد بطولات محفوظة بعد" },
  "host a group game": { fr: "Organiser une partie de groupe", es: "Crear una partida de grupo", pt: "Criar um jogo em grupo", ar: "استضافة مباراة جماعية" },
  "join with code": { fr: "Rejoindre avec un code", es: "Unirse con código", pt: "Entrar com código", ar: "الانضمام برمز" },
  "play a casual round": { fr: "Jouer une partie amicale", es: "Jugar ronda amistosa", pt: "Jogar rodada amistosa", ar: "العب جولة ودية" },
  "live now": { fr: "EN DIRECT", es: "EN VIVO", pt: "AO VIVO", ar: "مباشر الآن" },
  "pro-am tour": { fr: "Tour Pro-Am", es: "Tour Pro-Am", pt: "Tour Pro-Am", ar: "جولة برو-أم" },
  "pros only": { fr: "Pros uniquement", es: "Solo Pros", pt: "Apenas Pros", ar: "محترفون فقط" },
  "open": { fr: "Ouvert", es: "Abierto", pt: "Aberto", ar: "مفتوح" },
  "closed": { fr: "Fermé", es: "Cerrado", pt: "Encerrado", ar: "مغلق" },

  // ── Common Buttons & Actions ──
  "save": { fr: "Enregistrer", es: "Guardar", pt: "Salvar", ar: "حفظ" },
  "save changes": { fr: "Enregistrer les modifications", es: "Guardar cambios", pt: "Salvar alterações", ar: "حفظ التغييرات" },
  "saving...": { fr: "Enregistrement...", es: "Guardando...", pt: "Salvando...", ar: "جاري الحفظ..." },
  "cancel": { fr: "Annuler", es: "Cancelar", pt: "Cancelar", ar: "إلغاء" },
  "confirm": { fr: "Confirmer", es: "Confirmar", pt: "Confirmar", ar: "تأكيد" },
  "close": { fr: "Fermer", es: "Cerrar", pt: "Fechar", ar: "إغلاق" },
  "back": { fr: "Retour", es: "Atrás", pt: "Voltar", ar: "رجوع" },
  "done": { fr: "Terminé", es: "Listo", pt: "Concluído", ar: "تم" },
  "search": { fr: "Rechercher", es: "Buscar", pt: "Pesquisar", ar: "بحث" },
  "share": { fr: "Partager", es: "Compartir", pt: "Compartilhar", ar: "مشاركة" },
  "loading...": { fr: "Chargement...", es: "Cargando...", pt: "Carregando...", ar: "جاري التحميل..." },
};

const originalTextMap = new WeakMap<Text, string>();
const originalPlaceholderMap = new WeakMap<HTMLInputElement | HTMLTextAreaElement, string>();
const loadedPacks: Partial<Record<Exclude<SupportedLanguageCode, "en">, Record<string, string>>> = {};

async function loadLanguagePack(
  lang: Exclude<SupportedLanguageCode, "en">,
): Promise<Record<string, string>> {
  if (loadedPacks[lang]) return loadedPacks[lang]!;
  let pack: Record<string, string> = {};
  if (lang === "fr") {
    const mod = await import("../_lib/translations/fr");
    pack = mod.FR_EXTRA_PHRASES || {};
  } else if (lang === "es") {
    const mod = await import("../_lib/translations/es");
    pack = mod.ES_EXTRA_PHRASES || {};
  } else if (lang === "pt") {
    const mod = await import("../_lib/translations/pt");
    pack = mod.PT_EXTRA_PHRASES || {};
  } else if (lang === "ar") {
    const mod = await import("../_lib/translations/ar");
    pack = mod.AR_EXTRA_PHRASES || {};
  }
  loadedPacks[lang] = pack;
  return pack;
}

function translateDynamicPattern(trimmed: string, lang: Exclude<SupportedLanguageCode, "en">): string | null {
  // 1. "Step X of Y"
  const stepM = trimmed.match(/^step\s+(\d+)\s+of\s+(\d+)$/i);
  if (stepM) {
    const [, a, b] = stepM;
    if (lang === "fr") return `Étape ${a} sur ${b}`;
    if (lang === "es") return `Paso ${a} de ${b}`;
    if (lang === "pt") return `Passo ${a} de ${b}`;
    if (lang === "ar") return `الخطوة ${a} من ${b}`;
  }
  // 2. "Hole X"
  const holeM = trimmed.match(/^hole\s+(\d+)$/i);
  if (holeM) {
    const [, n] = holeM;
    if (lang === "fr") return `Trou ${n}`;
    if (lang === "es") return `Hoyo ${n}`;
    if (lang === "pt") return `Buraco ${n}`;
    if (lang === "ar") return `الحفرة ${n}`;
  }
  // 3. "Round X"
  const roundM = trimmed.match(/^round\s+(\d+)$/i);
  if (roundM) {
    const [, n] = roundM;
    if (lang === "fr") return `Tour ${n}`;
    if (lang === "es") return `Ronda ${n}`;
    if (lang === "pt") return `Rodada ${n}`;
    if (lang === "ar") return `الجولة ${n}`;
  }
  // 4. "X Holes"
  const holesM = trimmed.match(/^(\d+)\s+holes$/i);
  if (holesM) {
    const [, n] = holesM;
    if (lang === "fr") return `${n} trous`;
    if (lang === "es") return `${n} hoyos`;
    if (lang === "pt") return `${n} buracos`;
    if (lang === "ar") return `${n} حفرة`;
  }
  // 5. "X Players" / "1 Player"
  const playersM = trimmed.match(/^(\d+)\s+players?$/i);
  if (playersM) {
    const [, n] = playersM;
    const isOne = n === "1";
    if (lang === "fr") return `${n} ${isOne ? "joueur" : "joueurs"}`;
    if (lang === "es") return `${n} ${isOne ? "jugador" : "jugadores"}`;
    if (lang === "pt") return `${n} ${isOne ? "jogador" : "jogadores"}`;
    if (lang === "ar") return `${n} ${isOne ? "لاعب" : "لاعبين"}`;
  }
  // 6. "Under $X" / "Under ₦X"
  const underM = trimmed.match(/^under\s+(.+)$/i);
  if (underM) {
    const [, amt] = underM;
    if (lang === "fr") return `Moins de ${amt}`;
    if (lang === "es") return `Menos de ${amt}`;
    if (lang === "pt") return `Abaixo de ${amt}`;
    if (lang === "ar") return `أقل من ${amt}`;
  }
  return null;
}

function translatePhrase(raw: string, lang: SupportedLanguageCode): string | null {
  if (lang === "en") return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 220) return null;
  const normalized = trimmed.toLowerCase().replace(/\s+/g, " ");
  const translated =
    RAW_PHRASES[normalized]?.[lang] ||
    loadedPacks[lang]?.[normalized] ||
    translateDynamicPattern(trimmed, lang);
  if (!translated) return null;
  // Preserve leading/trailing whitespace
  const lead = raw.match(/^\s*/)?.[0] || "";
  const trail = raw.match(/\s*$/)?.[0] || "";
  return `${lead}${translated}${trail}`;
}

function applyTranslationsToRoot(root: HTMLElement, lang: SupportedLanguageCode) {
  // 1. Walk text nodes
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node = walker.nextNode() as Text | null;
  while (node) {
    const parentTag = node.parentElement?.tagName;
    if (parentTag !== "SCRIPT" && parentTag !== "STYLE" && parentTag !== "OPTION") {
      if (lang === "en") {
        const orig = originalTextMap.get(node);
        if (orig !== undefined && node.nodeValue !== orig) {
          node.nodeValue = orig;
        }
      } else {
        const current = node.nodeValue || "";
        const source = originalTextMap.get(node) ?? current;
        const translated = translatePhrase(source, lang);
        if (translated && translated !== current) {
          if (!originalTextMap.has(node)) {
            originalTextMap.set(node, current);
          }
          node.nodeValue = translated;
        }
      }
    }
    node = walker.nextNode() as Text | null;
  }

  // 2. Translate input/textarea placeholders
  const inputs = root.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
    "input[placeholder], textarea[placeholder]",
  );
  inputs.forEach((el) => {
    if (lang === "en") {
      const orig = originalPlaceholderMap.get(el);
      if (orig !== undefined && el.placeholder !== orig) {
        el.placeholder = orig;
      }
    } else {
      const source = originalPlaceholderMap.get(el) ?? el.placeholder;
      const translated = translatePhrase(source, lang);
      if (translated && translated !== el.placeholder) {
        if (!originalPlaceholderMap.has(el)) {
          originalPlaceholderMap.set(el, el.placeholder);
        }
        el.placeholder = translated;
      }
    }
  });
}

export function MobileAutoTranslator({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const { lang, dir } = useMobileI18n();
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    let cancelled = false;
    applyTranslationsToRoot(root, lang);

    if (lang === "en") return;

    // Lazy-load the full 894-phrase pack for the active language, then re-apply immediately
    void loadLanguagePack(lang).then(() => {
      if (!cancelled && rootRef.current) {
        applyTranslationsToRoot(rootRef.current, lang);
      }
    });

    let rafId = 0;
    const observer = new MutationObserver(() => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        if (rootRef.current) {
          applyTranslationsToRoot(rootRef.current, lang);
        }
      });
    });

    observer.observe(root, {
      childList: true,
      subtree: true,
      characterData: true,
    });

    return () => {
      cancelled = true;
      observer.disconnect();
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [lang]);

  return (
    <div ref={rootRef} dir={dir} className={className || "flex-1 flex flex-col min-h-0 h-full"}>
      {children}
    </div>
  );
}
