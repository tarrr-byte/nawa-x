
import { NextResponse } from "next/server";
import { prisma } from "../../../lib/prisma";
import { getTenantSession } from "../../../lib/auth-server";

function normalizeDomain(value: unknown): string | null {
  if (typeof value !== "string") return null;

  const domain = value.trim().toLowerCase();

  if (
    !domain ||
    domain.length > 253 ||
    domain.includes("://") ||
    /[/:?#@*\\\s]/.test(domain) ||
    domain.startsWith(".") ||
    domain.endsWith(".")
  ) {
    return null;
  }

  const labels = domain.split(".");

  if (
    labels.length < 2 ||
    labels.some(
      (label) =>
        label.length < 1 ||
        label.length > 63 ||
        !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(label)
    )
  ) {
    return null;
  }

  return domain;
}

export async function GET(request: Request) {
  const session = await getTenantSession();

  if (!session) {
    return NextResponse.json(
      { success: false, message: "Unauthorized. Please log in." },
      { status: 401 }
    );
  }

  try {
    const { searchParams } = new URL(request.url);

    const page = Number(searchParams.get("page") ?? "1");
    const limit = Number(searchParams.get("limit") ?? "20");
    const search = searchParams.get("search")?.trim() ?? "";

    if (
      !Number.isSafeInteger(page) ||
      page < 1 ||
      !Number.isSafeInteger(limit) ||
      limit < 1 ||
      limit > 100 ||
      search.length > 100
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid pagination or search parameters" },
        { status: 400 }
      );
    }

    const status = searchParams.get("status");
    const trustStatus = searchParams.get("trustStatus");
    const nawalaStatus = searchParams.get("nawalaStatus");

    const validDomainStatuses = ["ACTIVE", "INACTIVE"];
    const validTrustStatuses = ["ALLOWED", "BLOCKED", "PENDING"];
    const validNawalaStatuses = [
      "ALLOWED",
      "BLOCKED",
      "PENDING",
      "UNKNOWN",
    ];

    if (
      (status && !validDomainStatuses.includes(status)) ||
      (trustStatus && !validTrustStatuses.includes(trustStatus)) ||
      (nawalaStatus && !validNawalaStatuses.includes(nawalaStatus))
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid filter parameters" },
        { status: 400 }
      );
    }

    const sortBy = searchParams.get("sortBy") ?? "createdAt";
    const sortOrder = searchParams.get("sortOrder") ?? "desc";

    if (
      !["domain", "createdAt", "updatedAt"].includes(sortBy) ||
      !["asc", "desc"].includes(sortOrder)
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid sorting parameters" },
        { status: 400 }
      );
    }

    const domainWhere = {
      ...(search
        ? {
            domain: {
              contains: search,
              mode: "insensitive" as const,
            },
          }
        : {}),
      ...(trustStatus
        ? {
            trustStatus: trustStatus as "ALLOWED" | "BLOCKED" | "PENDING",
          }
        : {}),
      ...(nawalaStatus
        ? {
            nawalaStatus: nawalaStatus as
              | "ALLOWED"
              | "BLOCKED"
              | "PENDING"
              | "UNKNOWN",
          }
        : {}),
    };

    const where = {
      tenantId: session.tenantId,
      deletedAt: null,
      ...(status
        ? { status: status as "ACTIVE" | "INACTIVE" }
        : {}),
      ...(Object.keys(domainWhere).length > 0
        ? { domain: { is: domainWhere } }
        : {}),
    };

    const orderBy =
      sortBy === "domain"
        ? { domain: { domain: sortOrder as "asc" | "desc" } }
        : { [sortBy]: sortOrder as "asc" | "desc" };

    const [tenantDomains, total] = await Promise.all([
      prisma.tenantDomain.findMany({
        where,
        include: { domain: true },
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.tenantDomain.count({ where }),
    ]);

    const domains = tenantDomains.map((item) => ({
      ...item.domain,
      id: item.id,
      domainId: item.domainId,
      status: item.status,
      tenantDomainId: item.id,
    }));

    return NextResponse.json({
      success: true,
      message: "Domains retrieved successfully",
      total,
      pagination: {
        page,
        limit,
        totalPages: Math.ceil(total / limit),
        hasNextPage: page * limit < total,
        hasPreviousPage: page > 1,
      },
      data: domains,
    });
  } catch (error) {
    console.error("Failed to retrieve domains:", error);

    return NextResponse.json(
      { success: false, message: "Failed to retrieve domains" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const session = await getTenantSession();

  if (!session) {
    return NextResponse.json(
      { success: false, message: "Unauthorized. Please log in." },
      { status: 401 }
    );
  }

  try {
    const body = await request.json();
    const domain = normalizeDomain(body.domain);

    if (!domain) {
      return NextResponse.json(
        { success: false, message: "Invalid domain format" },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const globalDomain = await tx.domain.upsert({
        where: { domain },
        create: { domain },
        update: {},
      });

      const existing = await tx.tenantDomain.findUnique({
        where: {
          tenantId_domainId: {
            tenantId: session.tenantId!,
            domainId: globalDomain.id,
          },
        },
      });

      if (existing && existing.deletedAt === null) {
        throw new Error("DOMAIN_ALREADY_EXISTS");
      }

      const tenantDomain = existing
        ? await tx.tenantDomain.update({
            where: {
              id_tenantId: {
                id: existing.id,
                tenantId: session.tenantId!,
              },
            },
            data: {
              deletedAt: null,
              isActive: true,
              status: "ACTIVE",
            },
            include: { domain: true },
          })
        : await tx.tenantDomain.create({
            data: {
              tenantId: session.tenantId!,
              domainId: globalDomain.id,
            },
            include: { domain: true },
          });

      return {
        ...tenantDomain.domain,
        id: tenantDomain.id,
        domainId: tenantDomain.domainId,
        status: tenantDomain.status,
        tenantDomainId: tenantDomain.id,
      };
    });

    return NextResponse.json(
      {
        success: true,
        message: "Domain added successfully",
        data: result,
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof Error && error.message === "DOMAIN_ALREADY_EXISTS") {
      return NextResponse.json(
        { success: false, message: "Domain already exists in this tenant" },
        { status: 409 }
      );
    }

    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { success: false, message: "Domain already exists in this tenant" },
        { status: 409 }
      );
    }

    console.error("Failed to add domain:", error);

    return NextResponse.json(
      { success: false, message: "Failed to add domain" },
      { status: 500 }
    );
  }
}
