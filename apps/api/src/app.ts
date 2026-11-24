// import express from "express";
// import cors from "cors";

// import env from "./config/env";

// import notFound from "./http/handlers/notFound";
// import errorHandler from "./http/handlers/errorHandler";

// const app = express();

// app.use(
//     cors({
//         origin: env.CORS_ORIGIN,
//     }),
// );

// app.use(express.json());

// app.get("/health", (req, res) => {
//     res.json({
//         status: "ok",
//     });
// });

// // Здесь позже подключим маршруты:
// // app.use("/api/products", productRoutes);
// // app.use("/api/categories", categoryRoutes);
// // app.use("/api/orders", orderRoutes);

// app.use(notFound);
// app.use(errorHandler);

// export default app;
