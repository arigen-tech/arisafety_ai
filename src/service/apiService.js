import { API_HOST, getApiUrl } from "../config/apiConfig";

const createRequestError = (status, message, response) => {
  const error = new Error(message);
  error.status = status;
  error.message = message;
  error.response = response;
  return error;
};

const getResponseErrorMessage = (responseData, statusText) => {
  const detail = responseData && typeof responseData === "object"
    ? responseData.detail
    : null;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    return detail
      .map((item) => {
        const location = Array.isArray(item?.loc) ? item.loc.join(".") : "";
        return [location, item?.msg].filter(Boolean).join(": ");
      })
      .join("; ");
  }
  return (
    (responseData && typeof responseData === "object" && responseData.message) ||
    (typeof responseData === "string" && responseData) ||
    statusText ||
    "Request failed"
  );
};

/**
 * Function to call GET API
 * @param {string} endpoint - The API endpoint
 * @param {object} headers - Optional headers
 * @returns {Promise<object>} - API response
 */
export const getRequest = async (endpoint, headers = {}) => {
  try {
    let token;
    if (localStorage.token) {
      token = { Authorization: `Bearer ${localStorage.getItem("token")}` };
    } else {
      token = { Authorization: `Bearer ${sessionStorage.getItem("token")}` };
    }
    const response = await fetch(getApiUrl(endpoint), {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        ...token,
        ...headers,
      },
    });

    const isJsonResponse = response.headers
      .get("content-type")
      ?.includes("application/json");
    const data = isJsonResponse ? await response.json() : await response.text();

    if (!response.ok) {
      throw createRequestError(
        response.status,
        getResponseErrorMessage(data, response.statusText),
        data,
      );
    }

    return data;
  } catch (error) {
    console.error("GET Error:", error);
    throw error;
  }
};

// apiService.js

/**
 * GET request for PUBLIC endpoints (no Authorization header sent).
 * Use this for whitelisted / permitAll endpoints such as login-page helpers.
 *
 * @param {string} endpoint - The API endpoint
 * @param {object} headers  - Optional extra headers
 * @returns {Promise<object>} - API response (parsed JSON or text)
 */
export const getPublicRequest = async (endpoint, headers = {}) => {
  try {
    const response = await fetch(getApiUrl(endpoint), {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        ...headers,         
      },
    });

    const isJsonResponse = response.headers
      .get("content-type")
      ?.includes("application/json");
    const data = isJsonResponse ? await response.json() : await response.text();

    if (!response.ok) {
      const message =
        (data && typeof data === "object" && data.message) ||
        (typeof data === "string" && data) ||
        response.statusText ||
        "Request failed";

      throw createRequestError(response.status, message, data);
    }

    return data;
  } catch (error) {
    console.error("GET (public) Error:", error);
    throw error;
  }
};

export const getImageRequest = async (
  endpoint,
  headers = {},
  responseType = "json",
) => {
  try {
    let token;
    if (localStorage.token) {
      token = { Authorization: `Bearer ${localStorage.getItem("token")}` };
    } else {
      token = { Authorization: `Bearer ${sessionStorage.getItem("token")}` };
    }

    const response = await fetch(getApiUrl(endpoint), {
      method: "GET",
      headers: {
        ...(responseType === "json" && { "Content-Type": "application/json" }),
        ...token,
        ...headers,
      },
    });

    if (!response.ok) {
      const responseBody = await response.text();
      let message = `GET request failed: ${response.status}`;
      if (responseBody) {
        try {
          const errorBody = JSON.parse(responseBody);
          const detail = errorBody?.detail ?? errorBody?.message;
          message = Array.isArray(detail)
            ? detail.map((item) => item?.msg).filter(Boolean).join("; ") || message
            : typeof detail === "string" && detail
              ? detail
              : responseBody;
        } catch {
          message = responseBody;
        }
      }
      throw new Error(message);
    }

    switch (responseType) {
      case "blob":
        return await response.blob();
      case "text":
        return await response.text();
      case "json":
      default:
        return await response.json();
    }
  } catch (error) {
    console.error("GET Error:", error);
    throw error;
  }
};

/**
 * Function to call POST API
 * @param {string} endpoint - The API endpoint
 * @param {object} data - Request body
 * @param {object} headers - Optional headers
 * @returns {Promise<object>} - API response
 */
export const postRequest = async (endpoint, data, options = {}) => {
  try {
    let token;
    if (localStorage.token) {
      token = { Authorization: `Bearer ${localStorage.getItem("token")}` };
    } else {
      token = { Authorization: `Bearer ${sessionStorage.getItem("token")}` };
    }

    const isMultipart = options.isMultipart;

    const response = await fetch(getApiUrl(endpoint), {
      method: "POST",
      headers: {
        ...token,
        ...(isMultipart ? {} : { "Content-Type": "application/json" }),
      },
      body: isMultipart ? data : JSON.stringify(data),
    });

    const isJsonResponse = response.headers
      .get("content-type")
      ?.includes("application/json");
    const responseData = isJsonResponse ? await response.json() : await response.text();

    if (!response.ok) {
      throw createRequestError(
        response.status,
        getResponseErrorMessage(responseData, response.statusText),
        responseData,
      );
    }

    return responseData;
  } catch (error) {
    console.error("POST Error:", error);
    throw error;
  }
};

export const patchRequest = async (endpoint, data, options = {}) => {
  try {
    const token = localStorage.getItem("token") || sessionStorage.getItem("token");
    const isMultipart = options.isMultipart;
    const response = await fetch(getApiUrl(endpoint), {
      method: "PATCH",
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(isMultipart ? {} : { "Content-Type": "application/json" }),
      },
      body: isMultipart ? data : JSON.stringify(data),
    });

    const isJsonResponse = response.headers.get("content-type")?.includes("application/json");
    const responseData = isJsonResponse ? await response.json() : await response.text();

    if (!response.ok) {
      const message =
        (responseData && typeof responseData === "object" && responseData.detail) ||
        (responseData && typeof responseData === "object" && responseData.message) ||
        (typeof responseData === "string" && responseData) ||
        response.statusText ||
        "Request failed";
      throw createRequestError(response.status, message, responseData);
    }

    return responseData;
  } catch (error) {
    console.error("PATCH Error:", error);
    throw error;
  }
};

/**
 * Function to call POST API for PUBLIC (whitelisted / permitAll) endpoints.
 * Never sends an Authorization header — use for login, OTP, signup, etc.
 *
 * @param {string} endpoint - The API endpoint
 * @param {object} data - Request body
 * @param {object} options - Optional options ({ isMultipart: true } for FormData)
 * @returns {Promise<object>} - API response
 */
export const postPublicRequest = async (endpoint, data, options = {}) => {
  try {
    const isMultipart = options.isMultipart;

    const response = await fetch(getApiUrl(endpoint), {
      method: "POST",
      headers: {
       
        ...(isMultipart ? {} : { "Content-Type": "application/json" }),
      },
      body: isMultipart ? data : JSON.stringify(data),
    });

    const isJsonResponse = response.headers
      .get("content-type")
      ?.includes("application/json");
    const responseData = isJsonResponse
      ? await response.json()
      : await response.text();

    if (!response.ok) {
      const message =
        (responseData && typeof responseData === "object" && responseData.message) ||
        (typeof responseData === "string" && responseData) ||
        response.statusText ||
        "Request failed";

      throw createRequestError(response.status, message, responseData);
    }

    return responseData;
  } catch (error) {
    console.error("POST (public) Error:", error);
    throw error;
  }
};

/**
 * Function to call POST API with FormData
 * @param {string} endpoint - The API endpoint
 * @param {FormData} formData - FormData object
 * @returns {Promise<object>} - API response
 */
export const postRequestWithFormData = async (endpoint, formData) => {
  try {
    let token =
      localStorage.getItem("token") || sessionStorage.getItem("token");

    console.log(`Sending request to: ${endpoint}`);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000);
    const response = await fetch(getApiUrl(endpoint), {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`, 
      },
      body: formData,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Server response:", errorText);
      throw new Error(
        `POST request failed: ${response.status} - ${errorText || response.statusText}`,
      );
    }

    return await response.json();
  } catch (error) {
    console.error("POST Error:", error);

    if (error.name === "AbortError") {
      throw new Error(
        "Request timed out. Please check your network connection and try again.",
      );
    } else if (error.message.includes("Failed to fetch")) {
      throw new Error(
        "Network connection error. Please check if the server is running and accessible.",
      );
    }

    throw error;
  }
};

/**
 * Function to call PUT API with FormData
 * @param {string} endpoint - The API endpoint
 * @param {FormData} formData - FormData object
 * @returns {Promise<object>} - API response
 */
export const putRequestWithFormData = async (endpoint, formData) => {
  try {
    let token =
      localStorage.getItem("token") || sessionStorage.getItem("token");

    console.log(`Sending PUT request to: ${endpoint}`);

    const response = await fetch(getApiUrl(endpoint), {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: formData,
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Server response:", errorText);
      throw new Error(
        `PUT request failed: ${response.status} - ${errorText || response.statusText}`,
      );
    }

    return await response.json();
  } catch (error) {
    console.error("PUT Error:", error);

    if (error.message.includes("Failed to fetch")) {
      throw new Error(
        "Network connection error. Please check if the server is running and accessible.",
      );
    }

    throw error;
  }
};

/**
 * Function to call PUT API
 * @param {string} endpoint - The API endpoint
 * @param {object} data - Request body
 * @param {object} headers - Optional headers
 * @returns {Promise<object>} - API response
 */
export const putRequest = async (endpoint, data, headers = {}) => {
  try {
    let token;

    if (localStorage.token) {
      token = {
        Authorization: `Bearer ${localStorage.getItem("token")}`
      };
    } else {
      token = {
        Authorization: `Bearer ${sessionStorage.getItem("token")}`
      };
    }

    const response = await fetch(getApiUrl(endpoint), {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        ...token,
        ...headers,
      },
      body: JSON.stringify(data),
    });

    const isJsonResponse = response.headers
      .get("content-type")
      ?.includes("application/json");

    const responseData = isJsonResponse
      ? await response.json()
      : await response.text();

    if (!response.ok) {
      const message =
        (responseData &&
          typeof responseData === "object" &&
          responseData.message) ||
        (typeof responseData === "string" && responseData) ||
        response.statusText ||
        `PUT request failed: ${response.status}`;

      throw createRequestError(response.status, message, responseData);
    }

    return {
      status: response.status,
      data: responseData,
    };

  } catch (error) {
    console.error("PUT Error:", error);
    throw error;
  }
};

/**
 * Fetch PDF report from the server
 * @param {string} reportUrl - The base URL for the report endpoint
 * @param {string} flag - The flag parameter ('d' for download/view, 'p' for print)
 * @returns {Promise<Blob>} - Returns a promise that resolves to a PDF blob
 * @throws {Error} - Throws an error if the request fails
 */
export const fetchPdfReportForViewAndPrint = async (reportUrl, flag) => {
  const reportEndpoint = new URL(reportUrl, `${API_HOST.replace(/\/+$/, "")}/`);
  reportEndpoint.searchParams.set("flag", flag);
  const response = await fetch(getApiUrl(reportEndpoint.toString()), {
    method: "GET",
    headers: {
      Accept: "application/pdf",
    },
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch report: ${response.status} ${response.statusText}`);
  }

  return await response.blob();
};

const uploadFileWithJson = async (endpoint, jsonData, files) => {
  if (!files || !(files instanceof FileList || files instanceof File)) {
    throw new Error("No valid file provided!");
  }

  let token = localStorage.token
    ? { Authorization: `Bearer ${localStorage.getItem("token")}` }
    : { Authorization: `Bearer ${sessionStorage.getItem("token")}` };

  const formData = new FormData();
  formData.append(
    "json",
    new Blob([JSON.stringify(jsonData)], { type: "application/json" }),
  );

  // Add the file (only the first file if it's a FileList)
  if (files instanceof FileList) {
    formData.append("files", files[0]); // Backend expects a single file
  } else {
    formData.append("files", files); // Single file
  }

  try {
    const response = await fetch(getApiUrl(endpoint), {
      method: "POST",
      headers: { ...token },
      body: formData,
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    return await response.json();
  } catch (error) {
    console.error("Error during file upload:", error.message);
    throw error;
  }
};
export { uploadFileWithJson };

const updateFileWithJson = async (endpoint, jsonData, files) => {
  let token = localStorage.token
    ? { Authorization: `Bearer ${localStorage.getItem("token")}` }
    : { Authorization: `Bearer ${sessionStorage.getItem("token")}` };

  const formData = new FormData();
  formData.append(
    "json",
    new Blob([JSON.stringify(jsonData)], { type: "application/json" }),
  );

  if (files instanceof FileList) {
    formData.append("files", files[0]);
  } else {
    formData.append("files", files);
  }

  try {
    const response = await fetch(getApiUrl(endpoint), {
      method: "PUT",
      headers: { ...token },
      body: formData,
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    return await response.json();
  } catch (error) {
    console.error("Error during file upload:", error.message);
    throw error;
  }
};
export { updateFileWithJson };

async function uploadMultiFileWithJson(endpoint, jsonData, files1, files2) {
  let token;
  if (localStorage.token) {
    token = { Authorization: `Bearer ${localStorage.getItem("token")}` };
  } else {
    token = { Authorization: `Bearer ${sessionStorage.getItem("token")}` };
  }

  const formData = new FormData();
  formData.append(
    "json",
    new Blob([JSON.stringify(jsonData)], { type: "application/json" }),
  );
  formData.append(`bannerImage`, files1);
  formData.append(`thumbImage`, files2);

  try {
    const response = await fetch(getApiUrl(endpoint), {
      method: "POST",
      headers: {
        ...token,
      },
      body: formData,
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(errorText || `HTTP error! status: ${response.status}`);
    }

    return await response.json();
  } catch (error) {
    console.error("Error during file upload:", error.message);
    throw error;
  }
}

export { uploadMultiFileWithJson };

async function updateMultiFileWithJson(endpoint, jsonData, files1, files2) {
  let token;
  if (localStorage.token) {
    token = { Authorization: `Bearer ${localStorage.getItem("token")}` };
  } else {
    token = { Authorization: `Bearer ${sessionStorage.getItem("token")}` };
  }

  const formData = new FormData();
  formData.append(
    "json",
    new Blob([JSON.stringify(jsonData)], { type: "application/json" }),
  );
  if (files1) {
    formData.append("bannerImage", files1);
  }
  if (files2) {
    formData.append("thumbImage", files2);
  }

  try {
    const response = await fetch(getApiUrl(endpoint), {
      method: "PUT", // Use PUT or PATCH based on your API
      headers: {
        ...token,
      },
      body: formData,
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(errorText || `HTTP error! status: ${response.status}`);
    }

    return await response.json();
  } catch (error) {
    console.error("Error during file update:", error.message);
    throw error;
  }
}
export { updateMultiFileWithJson };
