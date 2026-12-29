import {
  schema,
  graph,
  asset,
  master,
  imagePair,
  operation,
} from "@morffxx/sdk";
import { z } from "zod";
import { writeFileSync } from "node:fs";
const paths: Record<string, unknown> = {};
function endpoint(name: string, type: string, request?: z.ZodType) {
  const data = request
    ? {
        requestBody: {
          required: true,
          content: { "application/json": { schema: z.toJSONSchema(request) } },
        },
      }
    : {};
  paths["/" + name] = {
    [request ? "post" : "get"]: {
      operationId: name,
      ...data,
      responses: {
        200: {
          description: "Success",
          content: {
            [type]: {
              schema:
                type === "application/json"
                  ? { type: "object" }
                  : { type: "string", format: "binary" },
            },
          },
        },
        default: { description: "Request failed" },
      },
    },
  };
}
const json = "application/json";
endpoint("doctor",json,z.strictObject({}))
for (const key of ["nodes", "health", "presets", "contract"])
  endpoint(key, json);
endpoint(
  "edit",
  json,
  z.union([
    z.strictObject({ graph, ...operation.shape }),
    z.strictObject({ project: master, ...operation.shape }),
  ]),
);
const dimension = z.int().positive().max(1024);
endpoint(
  "normalize",
  "application/octet-stream",
  z.object({ image: asset, width: dimension, height: dimension }),
);
const project = z.union([master, schema, graph]);
endpoint("master", json, project);
endpoint("validate", json, z.object({ project }));
endpoint(
  "frame",
  "image/png",
  z.object({
    project,
    images: imagePair.optional(),
    t: z.number().min(0).max(1).optional(),
  }),
);
endpoint(
  "video",
  "video/mp4",
  z.object({ project, images: imagePair.optional() }),
);
writeFileSync(
  "docs/morffxx.schema.json",
  JSON.stringify(z.toJSONSchema(master), null, 2) + "\n",
);
writeFileSync(
  "docs/openapi.json",
  JSON.stringify(
    {
      openapi: "3.1.0",
      info: { title: "morffxx", version: "0.1.0" },
      servers: [{ url: "http://127.0.0.1:3000/api/v1" }],
      paths,
    },
    null,
    2,
  ) + "\n",
);
