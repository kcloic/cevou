FROM docker.io/library/rust:1-slim-bookworm AS wasm
RUN apt-get update && apt-get install -y --no-install-recommends clang && rm -rf /var/lib/apt/lists/*
RUN rustup target add wasm32-unknown-unknown && cargo install wasm-bindgen-cli --version 0.2.130 --locked
WORKDIR /src
COPY Cargo.toml Cargo.lock ./
COPY core core
COPY cli cli
COPY wasm wasm
COPY templates templates
COPY assets assets
COPY skills skills
COPY example example
RUN cargo build -p cv-wasm --target wasm32-unknown-unknown --profile wasm \
 && wasm-bindgen --target web --remove-name-section --remove-producers-section \
      --out-dir /out target/wasm32-unknown-unknown/wasm/cv_wasm.wasm

FROM docker.io/library/node:24-alpine AS page
RUN npm install -g pnpm@12
WORKDIR /web
COPY web/package.json web/pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY web .
COPY assets/fonts /assets/fonts
COPY --from=wasm /out src/wasm
RUN pnpm build

FROM docker.io/nginxinc/nginx-unprivileged:alpine
COPY web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=page /web/dist /usr/share/nginx/html
EXPOSE 8080
