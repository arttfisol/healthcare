import { User } from "@/types";

export function saveUser(user: User) {
  if (typeof window !== "undefined") {
    document.cookie = `user=${JSON.stringify(user)}; path=/; max-age=86400`; // 24 hours
  }
}

export function getUser(): User | null {
  if (typeof window !== "undefined") {
    const cookies = document.cookie.split("; ");
    const userCookie = cookies.find((cookie) => cookie.startsWith("user="));
    if (userCookie) {
      try {
        return JSON.parse(decodeURIComponent(userCookie.split("=")[1]));
      } catch {
        return null;
      }
    }
  }
  return null;
}

export function getUserFromCookie(cookieString: string): User | null {
  const cookies = cookieString.split("; ");
  const userCookie = cookies.find((cookie) => cookie.startsWith("user="));
  if (userCookie) {
    try {
      return JSON.parse(decodeURIComponent(userCookie.split("=")[1]));
    } catch {
      return null;
    }
  }
  return null;
}

export function clearUser() {
  if (typeof window !== "undefined") {
    document.cookie = "user=; path=/; max-age=0";
  }
}

