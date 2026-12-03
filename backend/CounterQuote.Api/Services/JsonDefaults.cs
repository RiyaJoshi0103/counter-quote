using System.Text.Json;
using System.Text.Json.Serialization;

namespace CounterQuote.Api.Services;

public static class JsonDefaults
{
    public static readonly JsonSerializerOptions Options = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        PropertyNameCaseInsensitive = true,
        Converters = { new SinkTypeJsonConverter(), new JsonStringEnumConverter() }
    };
}
